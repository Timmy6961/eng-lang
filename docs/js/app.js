/**
 * ENG Studio — Main VS Code-Style Web IDE Controller
 */

import {
  EngError,
  EngInterpreter,
  EngParser,
  EngStopSignal,
  checkSyntax,
  parseSource,
} from './eng-engine.js';
import { registerEngLanguage } from './eng-monaco.js';
import { DEFAULT_FILES, GUIDE_SECTIONS } from './examples.js';

const STORAGE_FILES_KEY = 'eng_studio_files_v1';
const STORAGE_SETTINGS_KEY = 'eng_studio_settings_v1';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const state = {
  files: {},
  openTabs: ['examples/hello.eng'],
  activeFile: 'examples/hello.eng',
  dirtyFiles: new Set(),
  foldersOpen: { examples: true },
  settings: {
    theme: 'dark',
    fontSize: 14,
    wordWrap: true,
    minimap: true,
    autoCheck: true,
  },
  monaco: null,
  editor: null,
  fallbackTextarea: null,
  isRunning: false,
  currentInterp: null,
  pendingInputResolve: null,
  replInterp: new EngInterpreter({ outputFn: (m) => appendReplLine(m) }),
  replHistory: [],
  replHistoryIdx: -1,
  simInterp: null,
  checkTimer: null,
};

// ---------------------------------------------------------------------------
// DOM Helpers
// ---------------------------------------------------------------------------

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let toastTimeout = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.add('hidden'), 2600);
}

// ---------------------------------------------------------------------------
// Persistence & URL Sharing
// ---------------------------------------------------------------------------

function loadState() {
  try {
    const savedFiles = localStorage.getItem(STORAGE_FILES_KEY);
    state.files = savedFiles ? JSON.parse(savedFiles) : { ...DEFAULT_FILES };
  } catch {
    state.files = { ...DEFAULT_FILES };
  }

  // Ensure at least one file exists
  if (Object.keys(state.files).length === 0) {
    state.files = { ...DEFAULT_FILES };
  }

  try {
    const savedSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (savedSettings) {
      state.settings = { ...state.settings, ...JSON.parse(savedSettings) };
    }
  } catch {
    // ignore
  }

  // Check URL hash for shared code: #code=<base64>
  if (window.location.hash.startsWith('#code=')) {
    try {
      const b64 = window.location.hash.slice(6);
      const decoded = decodeURIComponent(escape(atob(b64)));
      state.files['shared.eng'] = decoded;
      state.openTabs = ['shared.eng', 'examples/hello.eng'];
      state.activeFile = 'shared.eng';
    } catch {
      // ignore invalid hash
    }
  } else if (!state.files[state.activeFile]) {
    state.activeFile = Object.keys(state.files)[0];
    state.openTabs = [state.activeFile];
  }
}

function saveFiles() {
  try {
    localStorage.setItem(STORAGE_FILES_KEY, JSON.stringify(state.files));
  } catch {
    // ignore quota errors
  }
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(state.settings));
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Editor Abstraction (Monaco or Fallback Textarea)
// ---------------------------------------------------------------------------

function getEditorValue() {
  if (state.editor) return state.editor.getValue();
  if (state.fallbackTextarea) return state.fallbackTextarea.value;
  return state.files[state.activeFile] || '';
}

function setEditorValue(code) {
  state.suppressChange = true;
  try {
    if (state.editor) {
      const model = state.editor.getModel();
      if (model && model.getValue() !== code) {
        state.editor.setValue(code);
      }
    } else if (state.fallbackTextarea) {
      state.fallbackTextarea.value = code;
    }
  } finally {
    state.suppressChange = false;
  }
}

function insertAtCursor(snippet) {
  if (state.editor) {
    const selection = state.editor.getSelection();
    state.editor.executeEdits('guide-insert', [
      { range: selection, text: snippet + '\n', forceMoveMarkers: true },
    ]);
    state.editor.focus();
  } else if (state.fallbackTextarea) {
    const ta = state.fallbackTextarea;
    const start = ta.selectionStart;
    ta.value = ta.value.slice(0, start) + snippet + '\n' + ta.value.slice(ta.selectionEnd);
    ta.dispatchEvent(new Event('input'));
    ta.focus();
  }
}

function jumpToLine(lineNum) {
  if (state.editor) {
    state.editor.revealLineInCenter(lineNum);
    state.editor.setPosition({ lineNumber: lineNum, column: 1 });
    state.editor.focus();
  } else if (state.fallbackTextarea) {
    state.fallbackTextarea.focus();
  }
}

function initMonaco() {
  const container = $('editor-container');

  const mountFallback = () => {
    container.innerHTML = '';
    const ta = document.createElement('textarea');
    ta.className = 'fallback-textarea';
    ta.spellcheck = false;
    ta.value = state.files[state.activeFile] || '';
    ta.addEventListener('input', () => handleCodeChanged(ta.value));
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const s = ta.selectionStart;
        ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = s + 4;
        handleCodeChanged(ta.value);
      }
    });
    container.appendChild(ta);
    state.fallbackTextarea = ta;
    runLiveCheck();
  };

  if (typeof window.require === 'undefined') {
    mountFallback();
    return;
  }

  let loaded = false;
  const fallbackTimer = setTimeout(() => {
    if (!loaded) mountFallback();
  }, 5500);

  try {
    window.require.config({
      paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs' },
    });
    window.require(['vs/editor/editor.main'], (monaco) => {
      loaded = true;
      clearTimeout(fallbackTimer);
      state.monaco = monaco;
      registerEngLanguage(monaco);

      container.innerHTML = '';
      const editor = monaco.editor.create(container, {
        value: state.files[state.activeFile] || '',
        language: 'eng',
        theme: state.settings.theme === 'dark' ? 'eng-dark' : 'eng-light',
        fontFamily: "'JetBrains Mono', Consolas, 'Courier New', monospace",
        fontSize: state.settings.fontSize,
        tabSize: 4,
        insertSpaces: true,
        wordWrap: state.settings.wordWrap ? 'on' : 'off',
        minimap: { enabled: state.settings.minimap },
        automaticLayout: true,
        scrollBeyondLastLine: false,
        smoothScrolling: true,
        cursorBlinking: 'smooth',
        padding: { top: 10, bottom: 16 },
        renderLineHighlight: 'all',
        suggestOnTriggerCharacters: true,
        quickSuggestions: true,
      });

      state.editor = editor;

      editor.onDidChangeModelContent(() => {
        handleCodeChanged(editor.getValue());
      });

      editor.onDidChangeCursorPosition((e) => {
        $('status-cursor').textContent = `Ln ${e.position.lineNumber}, Col ${e.position.column}`;
      });

      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runCurrentFile());
      editor.addCommand(monaco.KeyCode.F5, () => runCurrentFile());
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => saveCurrentFile());

      runLiveCheck();
    });
  } catch {
    clearTimeout(fallbackTimer);
    mountFallback();
  }
}

function handleCodeChanged(newCode) {
  if (state.suppressChange) return;
  state.files[state.activeFile] = newCode;
  state.dirtyFiles.add(state.activeFile);
  saveFiles();
  renderTabs();

  if (state.settings.autoCheck) {
    clearTimeout(state.checkTimer);
    state.checkTimer = setTimeout(runLiveCheck, 260);
  }
}

function saveCurrentFile() {
  state.files[state.activeFile] = getEditorValue();
  state.dirtyFiles.delete(state.activeFile);
  saveFiles();
  renderTabs();
  showToast(`Saved ${state.activeFile}`);
}

// ---------------------------------------------------------------------------
// Live Syntax Check & Diagnostics
// ---------------------------------------------------------------------------

function runLiveCheck(showFeedback = false) {
  const code = getEditorValue();
  const diagnostics = checkSyntax(code);

  // Update Monaco markers
  if (state.monaco && state.editor) {
    const model = state.editor.getModel();
    if (model) {
      const markers = diagnostics.map((d) => {
        const line = Math.min(Math.max(1, d.line), model.getLineCount());
        const lineLen = model.getLineLength(line);
        return {
          startLineNumber: line,
          startColumn: 1,
          endLineNumber: line,
          endColumn: Math.max(2, lineLen + 1),
          message: d.message,
          severity: state.monaco.MarkerSeverity.Error,
        };
      });
      state.monaco.editor.setModelMarkers(model, 'eng', markers);
    }
  }

  // Update badges & Problems panel
  $('badge-problems').textContent = String(diagnostics.length);
  $('status-error-count').textContent = String(diagnostics.length);

  const list = $('problems-list');
  if (diagnostics.length === 0) {
    list.innerHTML = '<p class="empty-hint">No syntax problems detected in this file.</p>';
    if (showFeedback) showToast(`eng check: ${state.activeFile} passed with 0 errors!`);
  } else {
    list.innerHTML = diagnostics
      .map(
        (d) => `
      <div class="problem-item" data-line="${d.line}">
        <div class="problem-head">
          <span>Error</span>
          <span class="problem-line-tag">${escapeHtml(state.activeFile)} : Line ${d.line}</span>
        </div>
        <div>${escapeHtml(d.message)}</div>
        ${
          d.suggestions && d.suggestions.length
            ? `<div class="problem-suggestions">Try: ${d.suggestions.map((s) => `<code>${escapeHtml(s)}</code>`).join(' &nbsp;·&nbsp; ')}</div>`
            : ''
        }
      </div>`
      )
      .join('');

    list.querySelectorAll('.problem-item').forEach((el) => {
      el.addEventListener('click', () => jumpToLine(parseInt(el.dataset.line, 10)));
    });

    if (showFeedback) {
      switchPanel('problems');
      showToast(`Found ${diagnostics.length} syntax problem(s).`);
    }
  }
  return diagnostics;
}

// ---------------------------------------------------------------------------
// File Tree & Tabs
// ---------------------------------------------------------------------------

function openFile(path) {
  if (!Object.prototype.hasOwnProperty.call(state.files, path)) return;
  if (!state.openTabs.includes(path)) {
    state.openTabs.push(path);
  }
  state.activeFile = path;
  setEditorValue(state.files[path]);
  renderFileTree();
  renderTabs();
  renderBreadcrumbs();
  runLiveCheck();
}

function closeTab(path, e) {
  if (e) e.stopPropagation();
  const idx = state.openTabs.indexOf(path);
  if (idx === -1) return;
  state.openTabs.splice(idx, 1);
  if (state.openTabs.length === 0) {
    const first = Object.keys(state.files)[0];
    if (first) state.openTabs.push(first);
  }
  if (state.activeFile === path && state.openTabs.length > 0) {
    openFile(state.openTabs[Math.max(0, idx - 1)]);
  } else {
    renderTabs();
  }
}

function createNewFile(suggestedName = '') {
  let name = suggestedName || window.prompt('New ENG file name (e.g. my_app.eng):', 'my_app.eng');
  if (!name) return;
  name = name.trim();
  if (!name.endsWith('.eng')) name += '.eng';
  if (state.files[name]) {
    openFile(name);
    return;
  }
  state.files[name] = `# ${name}\n\nremember message is "Hello from ${name}!"\nsay message\n`;
  saveFiles();
  openFile(name);
  showToast(`Created ${name}`);
}

function deleteFile(path, e) {
  if (e) e.stopPropagation();
  const keys = Object.keys(state.files);
  if (keys.length <= 1) {
    showToast('Cannot delete the last file in the workspace.');
    return;
  }
  if (!window.confirm(`Delete "${path}"?`)) return;
  delete state.files[path];
  state.dirtyFiles.delete(path);
  saveFiles();
  const tabIdx = state.openTabs.indexOf(path);
  if (tabIdx !== -1) state.openTabs.splice(tabIdx, 1);
  if (state.activeFile === path) {
    openFile(state.openTabs[0] || Object.keys(state.files)[0]);
  } else {
    renderFileTree();
    renderTabs();
  }
}

function renderFileTree() {
  const tree = $('file-tree');
  const paths = Object.keys(state.files).sort();
  const folders = {};
  const rootFiles = [];

  for (const p of paths) {
    if (p.includes('/')) {
      const [folder, ...rest] = p.split('/');
      if (!folders[folder]) folders[folder] = [];
      folders[folder].push({ path: p, name: rest.join('/') });
    } else {
      rootFiles.push({ path: p, name: p });
    }
  }

  let html = '';

  for (const [folder, items] of Object.entries(folders)) {
    const isOpen = state.foldersOpen[folder] !== false;
    html += `
      <div class="tree-folder" data-folder="${escapeHtml(folder)}">
        <span>${isOpen ? '▾' : '▸'}</span>
        <span>${escapeHtml(folder)}</span>
      </div>`;
    if (isOpen) {
      for (const item of items) {
        const active = item.path === state.activeFile ? 'active' : '';
        html += `
          <div class="tree-file ${active}" data-path="${escapeHtml(item.path)}" role="treeitem">
            <div class="tree-file-left">
              <span class="eng-file-pill">ENG</span>
              <span class="tree-file-name">${escapeHtml(item.name)}</span>
            </div>
            <div class="tree-file-actions">
              <button class="small-icon-btn btn-del-file" data-del="${escapeHtml(item.path)}" title="Delete">×</button>
            </div>
          </div>`;
      }
    }
  }

  for (const item of rootFiles) {
    const active = item.path === state.activeFile ? 'active' : '';
    html += `
      <div class="tree-file root-file ${active}" data-path="${escapeHtml(item.path)}" role="treeitem">
        <div class="tree-file-left">
          <span class="eng-file-pill">ENG</span>
          <span class="tree-file-name">${escapeHtml(item.name)}</span>
        </div>
        <div class="tree-file-actions">
          <button class="small-icon-btn btn-del-file" data-del="${escapeHtml(item.path)}" title="Delete">×</button>
        </div>
      </div>`;
  }

  tree.innerHTML = html;

  tree.querySelectorAll('.tree-folder').forEach((el) => {
    el.addEventListener('click', () => {
      const f = el.dataset.folder;
      state.foldersOpen[f] = state.foldersOpen[f] === false;
      renderFileTree();
    });
  });

  tree.querySelectorAll('.tree-file').forEach((el) => {
    el.addEventListener('click', () => openFile(el.dataset.path));
  });

  tree.querySelectorAll('.btn-del-file').forEach((btn) => {
    btn.addEventListener('click', (e) => deleteFile(btn.dataset.del, e));
  });
}

function renderTabs() {
  const list = $('tabs-list');
  list.innerHTML = state.openTabs
    .map((path) => {
      const name = path.split('/').pop();
      const active = path === state.activeFile ? 'active' : '';
      const dirty = state.dirtyFiles.has(path) ? '<span class="tab-dirty" title="Unsaved"></span>' : '';
      return `
        <div class="tab-item ${active}" data-path="${escapeHtml(path)}" role="tab">
          <span class="eng-file-pill">ENG</span>
          <span>${escapeHtml(name)}</span>
          ${dirty}
          <button class="tab-close" data-close="${escapeHtml(path)}" title="Close">×</button>
        </div>`;
    })
    .join('');

  list.querySelectorAll('.tab-item').forEach((el) => {
    el.addEventListener('click', () => openFile(el.dataset.path));
  });
  list.querySelectorAll('.tab-close').forEach((btn) => {
    btn.addEventListener('click', (e) => closeTab(btn.dataset.close, e));
  });
}

function renderBreadcrumbs() {
  const parts = ['eng-workspace', ...state.activeFile.split('/')];
  $('breadcrumb-path').textContent = parts.join(' › ');
}

// ---------------------------------------------------------------------------
// Running ENG Programs & Interactive Terminal
// ---------------------------------------------------------------------------

function appendTermLine(text, cls = '') {
  const out = $('terminal-output');
  const div = document.createElement('div');
  div.className = `term-line ${cls}`.trim();
  div.textContent = text;
  out.appendChild(div);
  out.scrollTop = out.scrollHeight;
}

function setRunningUI(running, statusText = null) {
  state.isRunning = running;
  $('btn-run').classList.toggle('hidden', running);
  $('btn-stop').classList.toggle('hidden', !running);
  $('dot-running').classList.toggle('hidden', !running);
  $('statusbar').classList.toggle('running', running);
  $('status-runtime').textContent = statusText || (running ? 'Running...' : 'Ready');
}

function stopRunning() {
  if (state.currentInterp) {
    state.currentInterp.stop();
  }
  if (state.pendingInputResolve) {
    const res = state.pendingInputResolve;
    state.pendingInputResolve = null;
    $('terminal-input-row').classList.add('hidden');
    res('');
  }
}

async function runCurrentFile() {
  if (state.isRunning) {
    stopRunning();
  }

  // Make sure bottom panel is visible
  $('bottom-panel').classList.remove('collapsed');
  switchPanel('terminal');

  const code = getEditorValue();
  const out = $('terminal-output');
  out.innerHTML = '';
  appendTermLine(`$ eng ${state.activeFile}`, 'term-meta');

  setRunningUI(true, `Running ${state.activeFile}...`);
  const startTime = performance.now();

  try {
    const program = parseSource(code);
    const interp = new EngInterpreter({
      outputFn: (msg) => appendTermLine(msg),
      inputFn: (promptText) =>
        new Promise((resolve) => {
          $('status-runtime').textContent = 'Waiting for input...';
          const row = $('terminal-input-row');
          const label = $('terminal-prompt-label');
          const input = $('terminal-input');
          label.textContent = promptText.trim();
          input.value = '';
          row.classList.remove('hidden');
          input.focus();
          state.pendingInputResolve = (val) => {
            row.classList.add('hidden');
            appendTermLine(`${promptText}${val}`, 'term-prompt');
            $('status-runtime').textContent = `Running ${state.activeFile}...`;
            resolve(val);
          };
        }),
      sleepFn: (secs) =>
        new Promise((resolve) => {
          const timer = setTimeout(resolve, secs * 1000);
          const checkStop = setInterval(() => {
            if (interp._stopped) {
              clearTimeout(timer);
              clearInterval(checkStop);
              resolve();
            }
          }, 50);
          setTimeout(() => clearInterval(checkStop), secs * 1000 + 60);
        }),
    });

    state.currentInterp = interp;
    await interp.execute(program);

    const elapsed = Math.round(performance.now() - startTime);
    updateVariablesPanel(interp);

    // Check if this program registered a Web Server or Discord Bot!
    if (interp.webServer && interp.webServer.routes.length > 0) {
      activateWebSimulator(interp);
      appendTermLine(
        `[ENG Web Server] Listening on simulated http://localhost:${interp.webServer.port} with ${interp.webServer.routes.length} route(s).`,
        'term-success'
      );
      appendTermLine('Tip: Test your routes live in the SIMULATOR tab!', 'term-meta');
      switchPanel('simulator');
    } else if (interp.discordBot && interp.discordBot.handlers.length > 0) {
      activateDiscordSimulator(interp);
      appendTermLine(
        `[ENG Discord Bot] Ready in Simulator with ${interp.discordBot.handlers.length} chat handler(s).`,
        'term-success'
      );
      appendTermLine('Tip: Chat with your bot live in the SIMULATOR tab!', 'term-meta');
      switchPanel('simulator');
    } else {
      appendTermLine(`Finished in ${elapsed}ms`, 'term-success');
    }
  } catch (err) {
    if (err instanceof EngStopSignal) {
      appendTermLine('Program stopped by user.', 'term-meta');
    } else if (err instanceof EngError) {
      appendTermLine(err.formatFriendly(), 'term-error');
    } else {
      appendTermLine(`Unexpected error: ${err.message || err}`, 'term-error');
    }
  } finally {
    state.currentInterp = null;
    state.pendingInputResolve = null;
    $('terminal-input-row').classList.add('hidden');
    setRunningUI(false, 'Ready');
  }
}

// ---------------------------------------------------------------------------
// Variables Inspector
// ---------------------------------------------------------------------------

function updateVariablesPanel(interp) {
  const entries = interp.globalEnv.toEntries();
  $('badge-variables').textContent = String(entries.length);
  const container = $('variables-list');

  if (entries.length === 0) {
    container.innerHTML = '<p class="empty-hint">No variables defined yet.</p>';
    return;
  }

  container.innerHTML = `
    <table class="var-table">
      <thead>
        <tr><th>Variable</th><th>Type</th><th>Value</th></tr>
      </thead>
      <tbody>
        ${entries
          .map(
            (e) => `
          <tr>
            <td>${escapeHtml(e.name)}</td>
            <td><span class="var-type-badge">${escapeHtml(e.type)}</span></td>
            <td>${escapeHtml(e.formatted)}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>`;
}

// ---------------------------------------------------------------------------
// Interactive ENG REPL
// ---------------------------------------------------------------------------

function appendReplLine(text, cls = '') {
  const out = $('repl-output');
  const div = document.createElement('div');
  div.className = `term-line ${cls}`.trim();
  div.textContent = text;
  out.appendChild(div);
  out.scrollTop = out.scrollHeight;
}

async function handleReplSubmit(line) {
  const trimmed = line.trim();
  if (!trimmed) return;

  state.replHistory.push(trimmed);
  state.replHistoryIdx = state.replHistory.length;
  appendReplLine(`eng> ${trimmed}`, 'term-prompt');

  if (trimmed.toLowerCase() === 'reset' || trimmed.toLowerCase() === 'clear') {
    state.replInterp = new EngInterpreter({ outputFn: (m) => appendReplLine(m) });
    if (trimmed.toLowerCase() === 'clear') {
      $('repl-output').innerHTML = '';
    } else {
      appendReplLine('REPL memory cleared.', 'term-meta');
    }
    return;
  }

  try {
    const parser = new EngParser();
    const known = new Set(state.replInterp.actions.keys());
    const prog = parser.parse(trimmed, known);
    for (const stmt of prog.statements) {
      await state.replInterp.executeStatement(stmt);
    }
    updateVariablesPanel(state.replInterp);
  } catch (err) {
    if (err instanceof EngError) {
      appendReplLine(err.formatFriendly(), 'term-error');
    } else {
      appendReplLine(String(err), 'term-error');
    }
  }
}

// ---------------------------------------------------------------------------
// Web API & Discord Bot Simulator
// ---------------------------------------------------------------------------

function activateWebSimulator(interp) {
  state.simInterp = interp;
  $('badge-simulator').classList.remove('hidden');
  $('simulator-empty').classList.add('hidden');
  $('sim-discord').classList.add('hidden');
  $('sim-web').classList.remove('hidden');

  $('sim-web-origin').textContent = `http://localhost:${interp.webServer.port}`;
  const pills = $('sim-web-routes');
  pills.innerHTML = interp.webServer.routes
    .map((r) => {
      const sample = r.route.replace(/\{[^}]+\}/g, 'Alice');
      return `<button class="sim-pill" data-route="${escapeHtml(sample)}">GET ${escapeHtml(sample)}</button>`;
    })
    .join('');

  pills.querySelectorAll('.sim-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('sim-web-path').value = btn.dataset.route;
      sendSimulatedWebRequest();
    });
  });

  $('sim-web-log').innerHTML =
    '<div class="term-meta">Click a route pill above or type any path and click Send Request.</div>';
}

async function sendSimulatedWebRequest() {
  if (!state.simInterp || !state.simInterp.webServer) return;
  const path = $('sim-web-path').value.trim() || '/';
  const res = await state.simInterp.dispatchWebRequest(path);
  const log = $('sim-web-log');
  const entry = document.createElement('div');
  entry.className = 'sim-response';
  const statusCls = res.status === 200 ? 'sim-status-ok' : 'sim-status-err';
  entry.innerHTML = `<div><span class="${statusCls}">${res.status}</span> GET <code>${escapeHtml(path)}</code></div><div>${escapeHtml(res.body)}</div>`;
  log.prepend(entry);
}

function activateDiscordSimulator(interp) {
  state.simInterp = interp;
  $('badge-simulator').classList.remove('hidden');
  $('simulator-empty').classList.add('hidden');
  $('sim-web').classList.add('hidden');
  $('sim-discord').classList.remove('hidden');

  const pills = $('sim-discord-triggers');
  pills.innerHTML = interp.discordBot.handlers
    .map((h) => {
      const sample = h.matchType === 'prefix' ? `${h.trigger} world` : h.trigger;
      return `<button class="sim-pill" data-msg="${escapeHtml(sample)}">Try: ${escapeHtml(sample)}</button>`;
    })
    .join('');

  pills.querySelectorAll('.sim-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('sim-discord-msg').value = btn.dataset.msg;
      sendSimulatedDiscordMessage();
    });
  });

  $('sim-discord-chat').innerHTML =
    '<div class="term-meta">#general — Your ENG Discord Bot is online! Send a message below.</div>';
}

async function sendSimulatedDiscordMessage() {
  if (!state.simInterp || !state.simInterp.discordBot) return;
  const input = $('sim-discord-msg');
  const msg = input.value.trim();
  if (!msg) return;
  const author = $('sim-discord-author').value.trim() || 'Alex';
  input.value = '';

  const chat = $('sim-discord-chat');
  const userRow = document.createElement('div');
  userRow.className = 'chat-msg';
  userRow.innerHTML = `<span class="chat-author">${escapeHtml(author)}</span>${escapeHtml(msg)}`;
  chat.appendChild(userRow);

  const replies = await state.simInterp.dispatchDiscordMessage(msg, author);
  for (const r of replies) {
    const botRow = document.createElement('div');
    botRow.className = 'chat-msg';
    botRow.innerHTML = `<span class="chat-bot-tag">ENG BOT</span>${escapeHtml(r)}`;
    chat.appendChild(botRow);
  }
  chat.scrollTop = chat.scrollHeight;
}

// ---------------------------------------------------------------------------
// Search & ENG Language Guide Sidebar
// ---------------------------------------------------------------------------

function runWorkspaceSearch(query) {
  const container = $('search-results');
  const q = query.trim().toLowerCase();
  if (!q) {
    container.innerHTML = '<p class="empty-hint">Type a word or phrase to search your workspace.</p>';
    return;
  }

  const matches = [];
  for (const [path, content] of Object.entries(state.files)) {
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (line.toLowerCase().includes(q)) {
        matches.push({ path, lineNum: idx + 1, text: line.trim() });
      }
    });
  }

  if (matches.length === 0) {
    container.innerHTML = `<p class="empty-hint">No matches found for "${escapeHtml(query)}".</p>`;
    return;
  }

  container.innerHTML = matches
    .slice(0, 60)
    .map(
      (m) => `
    <div class="search-match" data-path="${escapeHtml(m.path)}" data-line="${m.lineNum}">
      <div class="search-match-file">${escapeHtml(m.path)} : ${m.lineNum}</div>
      <div class="search-match-line">${escapeHtml(m.text)}</div>
    </div>`
    )
    .join('');

  container.querySelectorAll('.search-match').forEach((el) => {
    el.addEventListener('click', () => {
      openFile(el.dataset.path);
      jumpToLine(parseInt(el.dataset.line, 10));
    });
  });
}

function renderGuideSidebar() {
  const container = $('guide-content');
  container.innerHTML = GUIDE_SECTIONS.map(
    (sec, sIdx) => `
    <div class="guide-card">
      <h3>${escapeHtml(sec.title)}</h3>
      <p>${escapeHtml(sec.desc)}</p>
      ${sec.snippets
        .map(
          (sn, nIdx) => `
        <div class="guide-snippet">
          <div class="guide-snippet-head">
            <span>${escapeHtml(sn.label)}</span>
            <button class="mini-btn" data-s="${sIdx}" data-n="${nIdx}">Insert</button>
          </div>
          <pre>${escapeHtml(sn.code)}</pre>
        </div>`
        )
        .join('')}
    </div>`
  ).join('');

  container.querySelectorAll('.mini-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = GUIDE_SECTIONS[btn.dataset.s].snippets[btn.dataset.n].code;
      insertAtCursor(code);
      showToast('Inserted snippet into editor');
    });
  });
}

// ---------------------------------------------------------------------------
// Sidebar, Panel & Theme Switching
// ---------------------------------------------------------------------------

function switchSidebarView(viewName) {
  const sidebar = $('sidebar');
  const activeBtn = document.querySelector(`.activity-btn.active`);

  if (activeBtn && activeBtn.dataset.view === viewName && !sidebar.classList.contains('collapsed')) {
    sidebar.classList.add('collapsed');
    activeBtn.classList.remove('active');
    return;
  }

  sidebar.classList.remove('collapsed');
  document.querySelectorAll('.activity-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === viewName);
  });
  document.querySelectorAll('.sidebar-view').forEach((v) => {
    v.classList.toggle('active', v.id === `view-${viewName}`);
  });

  if (viewName === 'search') {
    setTimeout(() => $('search-input').focus(), 40);
  }
}

function switchPanel(panelName) {
  $('bottom-panel').classList.remove('collapsed');
  document.querySelectorAll('.panel-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.panel === panelName);
  });
  document.querySelectorAll('.panel-view').forEach((v) => {
    v.classList.toggle('active', v.id === `panel-${panelName}`);
  });
  if (panelName === 'repl') {
    setTimeout(() => $('repl-input').focus(), 30);
  }
}

function applyTheme(theme) {
  state.settings.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  $('setting-theme').value = theme;
  $('icon-theme-dark').classList.toggle('hidden', theme === 'light');
  $('icon-theme-light').classList.toggle('hidden', theme === 'dark');
  if (state.monaco) {
    state.monaco.editor.setTheme(theme === 'dark' ? 'eng-dark' : 'eng-light');
  }
  saveSettings();
}

function applyEditorSettings() {
  $('setting-fontsize').value = state.settings.fontSize;
  $('setting-fontsize-val').textContent = state.settings.fontSize;
  $('setting-wordwrap').checked = state.settings.wordWrap;
  $('setting-minimap').checked = state.settings.minimap;
  $('setting-autocheck').checked = state.settings.autoCheck;

  if (state.editor) {
    state.editor.updateOptions({
      fontSize: state.settings.fontSize,
      wordWrap: state.settings.wordWrap ? 'on' : 'off',
      minimap: { enabled: state.settings.minimap },
    });
  }
  saveSettings();
}

// ---------------------------------------------------------------------------
// Command Palette
// ---------------------------------------------------------------------------

let paletteSelectedIdx = 0;
let paletteFiltered = [];

function getPaletteCommands() {
  const cmds = [
    { label: 'ENG: Run Current File', shortcut: 'Ctrl+Enter', action: () => runCurrentFile() },
    { label: 'ENG: Check Syntax (eng check)', shortcut: '', action: () => runLiveCheck(true) },
    { label: 'File: New .eng File', shortcut: '', action: () => createNewFile() },
    { label: 'File: Save Current File', shortcut: 'Ctrl+S', action: () => saveCurrentFile() },
    { label: 'File: Download Current .eng File', shortcut: '', action: () => downloadCurrentFile() },
    { label: 'Share: Copy Shareable Program Link', shortcut: '', action: () => shareCurrentFile() },
    { label: 'View: Open ENG Language Guide', shortcut: '', action: () => switchSidebarView('guide') },
    { label: 'View: Open Interactive ENG REPL', shortcut: '', action: () => switchPanel('repl') },
    { label: 'View: Toggle Sidebar', shortcut: 'Ctrl+B', action: () => $('sidebar').classList.toggle('collapsed') },
    { label: 'View: Toggle Bottom Panel', shortcut: 'Ctrl+`', action: () => $('bottom-panel').classList.toggle('collapsed') },
    {
      label: 'Preferences: Toggle Dark+ / Light+ Theme',
      shortcut: '',
      action: () => applyTheme(state.settings.theme === 'dark' ? 'light' : 'dark'),
    },
  ];
  for (const path of Object.keys(state.files).sort()) {
    cmds.push({ label: `Open File: ${path}`, shortcut: '.eng', action: () => openFile(path) });
  }
  return cmds;
}

function openPalette() {
  $('palette-backdrop').classList.remove('hidden');
  const input = $('palette-input');
  input.value = '';
  renderPaletteList('');
  input.focus();
}

function closePalette() {
  $('palette-backdrop').classList.add('hidden');
}

function renderPaletteList(query) {
  const q = query.trim().toLowerCase();
  paletteFiltered = getPaletteCommands().filter((c) => c.label.toLowerCase().includes(q));
  paletteSelectedIdx = 0;

  const list = $('palette-list');
  list.innerHTML = paletteFiltered
    .map(
      (c, i) => `
    <div class="palette-item ${i === 0 ? 'selected' : ''}" data-idx="${i}">
      <span>${escapeHtml(c.label)}</span>
      ${c.shortcut ? `<kbd class="kbd">${escapeHtml(c.shortcut)}</kbd>` : ''}
    </div>`
    )
    .join('');

  list.querySelectorAll('.palette-item').forEach((el) => {
    el.addEventListener('click', () => {
      const cmd = paletteFiltered[parseInt(el.dataset.idx, 10)];
      closePalette();
      if (cmd) cmd.action();
    });
  });
}

// ---------------------------------------------------------------------------
// File Download / Upload / Share
// ---------------------------------------------------------------------------

function downloadCurrentFile() {
  const blob = new Blob([getEditorValue()], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = state.activeFile.split('/').pop();
  a.click();
  URL.revokeObjectURL(a.href);
}

function shareCurrentFile() {
  try {
    const encoded = btoa(unescape(encodeURIComponent(getEditorValue())));
    const url = `${window.location.origin}${window.location.pathname}#code=${encoded}`;
    navigator.clipboard.writeText(url).then(
      () => showToast('Shareable link copied to clipboard!'),
      () => {
        window.location.hash = `code=${encoded}`;
        showToast('Shareable link placed in URL bar!');
      }
    );
  } catch {
    showToast('Could not generate share link.');
  }
}

// ---------------------------------------------------------------------------
// Resizable Sashes
// ---------------------------------------------------------------------------

function initSashes() {
  // Sidebar resize
  const sashSidebar = $('sash-sidebar');
  const sidebar = $('sidebar');
  sashSidebar.addEventListener('mousedown', (e) => {
    e.preventDefault();
    sashSidebar.classList.add('dragging');
    const onMove = (ev) => {
      const newWidth = Math.min(480, Math.max(170, ev.clientX - 48));
      sidebar.style.width = `${newWidth}px`;
    };
    const onUp = () => {
      sashSidebar.classList.remove('dragging');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });

  // Bottom panel resize
  const sashPanel = $('sash-panel');
  const panel = $('bottom-panel');
  sashPanel.addEventListener('mousedown', (e) => {
    e.preventDefault();
    sashPanel.classList.add('dragging');
    const onMove = (ev) => {
      const fromBottom = window.innerHeight - ev.clientY - 24;
      const clamped = Math.min(window.innerHeight * 0.65, Math.max(110, fromBottom));
      panel.style.height = `${clamped}px`;
    };
    const onUp = () => {
      sashPanel.classList.remove('dragging');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });
}

// ---------------------------------------------------------------------------
// Event Listeners & Boot
// ---------------------------------------------------------------------------

function bindEvents() {
  // Titlebar actions
  $('btn-run').addEventListener('click', runCurrentFile);
  $('btn-stop').addEventListener('click', stopRunning);
  $('btn-check').addEventListener('click', () => runLiveCheck(true));
  $('btn-share').addEventListener('click', shareCurrentFile);
  $('btn-theme').addEventListener('click', () =>
    applyTheme(state.settings.theme === 'dark' ? 'light' : 'dark')
  );
  $('btn-command-palette').addEventListener('click', openPalette);
  $('btn-new-file-top').addEventListener('click', () => createNewFile());
  $('btn-toggle-guide-top').addEventListener('click', () => switchSidebarView('guide'));

  // Activity bar
  document.querySelectorAll('.activity-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchSidebarView(btn.dataset.view));
  });

  // Explorer buttons
  $('btn-new-file').addEventListener('click', () => createNewFile());
  $('btn-new-tab').addEventListener('click', () => createNewFile());
  $('btn-download-file').addEventListener('click', downloadCurrentFile);
  $('btn-upload-file').addEventListener('click', () => $('file-upload-input').click());
  $('file-upload-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const name = file.name.endsWith('.eng') ? file.name : `${file.name}.eng`;
      state.files[name] = String(reader.result);
      saveFiles();
      openFile(name);
      showToast(`Uploaded ${name}`);
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // Search
  $('search-input').addEventListener('input', (e) => runWorkspaceSearch(e.target.value));

  // Settings
  $('setting-theme').addEventListener('change', (e) => applyTheme(e.target.value));
  $('setting-fontsize').addEventListener('input', (e) => {
    state.settings.fontSize = parseInt(e.target.value, 10);
    applyEditorSettings();
  });
  $('setting-wordwrap').addEventListener('change', (e) => {
    state.settings.wordWrap = e.target.checked;
    applyEditorSettings();
  });
  $('setting-minimap').addEventListener('change', (e) => {
    state.settings.minimap = e.target.checked;
    applyEditorSettings();
  });
  $('setting-autocheck').addEventListener('change', (e) => {
    state.settings.autoCheck = e.target.checked;
    applyEditorSettings();
  });
  $('btn-reset-workspace').addEventListener('click', () => {
    if (!window.confirm('Reset all workspace files to the default ENG examples?')) return;
    state.files = { ...DEFAULT_FILES };
    state.dirtyFiles.clear();
    state.openTabs = ['examples/hello.eng'];
    saveFiles();
    openFile('examples/hello.eng');
    showToast('Workspace reset to defaults.');
  });

  // Bottom panel tabs & actions
  document.querySelectorAll('.panel-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchPanel(tab.dataset.panel));
  });
  $('status-problems').addEventListener('click', () => switchPanel('problems'));
  $('btn-toggle-panel').addEventListener('click', () =>
    $('bottom-panel').classList.toggle('collapsed')
  );
  $('btn-clear-panel').addEventListener('click', () => {
    const activeTab = document.querySelector('.panel-tab.active')?.dataset.panel;
    if (activeTab === 'repl') {
      $('repl-output').innerHTML = '';
    } else {
      $('terminal-output').innerHTML = '';
    }
  });

  // Terminal interactive input (`ask`)
  $('terminal-input-row').addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.pendingInputResolve) {
      const val = $('terminal-input').value;
      const resolve = state.pendingInputResolve;
      state.pendingInputResolve = null;
      resolve(val);
    }
  });

  // REPL input & history
  $('repl-input-row').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('repl-input');
    const val = input.value;
    input.value = '';
    handleReplSubmit(val);
  });
  $('repl-input').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && state.replHistory.length > 0) {
      e.preventDefault();
      state.replHistoryIdx = Math.max(0, state.replHistoryIdx - 1);
      e.target.value = state.replHistory[state.replHistoryIdx] || '';
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.replHistoryIdx = Math.min(state.replHistory.length, state.replHistoryIdx + 1);
      e.target.value = state.replHistory[state.replHistoryIdx] || '';
    }
  });

  // Simulator controls
  $('btn-sim-send').addEventListener('click', sendSimulatedWebRequest);
  $('sim-web-path').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendSimulatedWebRequest();
  });
  $('sim-discord-form').addEventListener('submit', (e) => {
    e.preventDefault();
    sendSimulatedDiscordMessage();
  });

  // Command palette events
  $('palette-backdrop').addEventListener('click', (e) => {
    if (e.target === $('palette-backdrop')) closePalette();
  });
  $('palette-input').addEventListener('input', (e) => renderPaletteList(e.target.value));
  $('palette-input').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePalette();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      paletteSelectedIdx = Math.min(paletteFiltered.length - 1, paletteSelectedIdx + 1);
      updatePaletteSelection();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      paletteSelectedIdx = Math.max(0, paletteSelectedIdx - 1);
      updatePaletteSelection();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = paletteFiltered[paletteSelectedIdx];
      closePalette();
      if (cmd) cmd.action();
    }
  });

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.shiftKey && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      openPalette();
    } else if (mod && e.key === 'Enter') {
      e.preventDefault();
      runCurrentFile();
    } else if (e.key === 'F5') {
      e.preventDefault();
      runCurrentFile();
    } else if (mod && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      $('sidebar').classList.toggle('collapsed');
    } else if (mod && e.key === '`') {
      e.preventDefault();
      $('bottom-panel').classList.toggle('collapsed');
    } else if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveCurrentFile();
    }
  });
}

function updatePaletteSelection() {
  document.querySelectorAll('.palette-item').forEach((el, i) => {
    el.classList.toggle('selected', i === paletteSelectedIdx);
    if (i === paletteSelectedIdx) el.scrollIntoView({ block: 'nearest' });
  });
}

// Boot
loadState();
applyTheme(state.settings.theme);
applyEditorSettings();
renderFileTree();
renderTabs();
renderBreadcrumbs();
renderGuideSidebar();
initSashes();
bindEvents();
initMonaco();
