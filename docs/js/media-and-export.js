/**
 * Audio Synthesizer (Web Audio API), Speech Synthesis, HTML5 Canvas Renderer,
 * and Standalone HTML App Exporter for ENG Studio.
 */

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(ctx, freq, startOffset, duration, type = 'sine', gainVal = 0.16) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(gainVal, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playEngSound(name = 'beep') {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const key = String(name).toLowerCase().trim();

  if (key === 'chime') {
    playTone(ctx, 523.25, 0, 0.18, 'triangle', 0.18);
    playTone(ctx, 659.25, 0.1, 0.25, 'triangle', 0.18);
  } else if (key === 'win' || key === 'victory') {
    playTone(ctx, 523.25, 0, 0.12, 'triangle', 0.18);
    playTone(ctx, 659.25, 0.1, 0.12, 'triangle', 0.18);
    playTone(ctx, 783.99, 0.2, 0.12, 'triangle', 0.18);
    playTone(ctx, 1046.5, 0.3, 0.3, 'triangle', 0.2);
  } else if (key === 'error' || key === 'buzz') {
    playTone(ctx, 180, 0, 0.18, 'sawtooth', 0.14);
    playTone(ctx, 140, 0.14, 0.22, 'sawtooth', 0.14);
  } else if (key === 'pop') {
    playTone(ctx, 420, 0, 0.07, 'sine', 0.18);
  } else if (key === 'jump') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(620, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } else if (key === 'laser') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(900, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } else {
    playTone(ctx, 440, 0, 0.14, 'sine', 0.16);
  }
}

export function speakEngText(text) {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore if speech synthesis is blocked
    }
  }
}

export function renderCanvasOp(canvas, op) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { cmd, args } = op;

  if (cmd === 'clear') {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }
  if (cmd === 'background') {
    ctx.fillStyle = String(args.color || '#0f172a');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return;
  }
  if (cmd === 'circle') {
    ctx.beginPath();
    ctx.arc(Number(args.x) || 0, Number(args.y) || 0, Math.max(1, Number(args.size) || 20), 0, Math.PI * 2);
    ctx.fillStyle = String(args.color || '#38bdf8');
    ctx.fill();
    return;
  }
  if (cmd === 'rect') {
    ctx.fillStyle = String(args.color || '#facc15');
    ctx.fillRect(
      Number(args.x) || 0,
      Number(args.y) || 0,
      Number(args.width) || 50,
      Number(args.height) || 50
    );
    return;
  }
  if (cmd === 'line') {
    ctx.beginPath();
    ctx.moveTo(Number(args.x1) || 0, Number(args.y1) || 0);
    ctx.lineTo(Number(args.x2) || 0, Number(args.y2) || 0);
    ctx.strokeStyle = String(args.color || '#ffffff');
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
    return;
  }
  if (cmd === 'text') {
    ctx.fillStyle = String(args.color || '#ffffff');
    ctx.font = '600 18px Inter, system-ui, sans-serif';
    ctx.fillText(String(args.text ?? ''), Number(args.x) || 10, Number(args.y) || 24);
  }
}

/**
 * Bundles the current ENG program + full ENG engine into a single standalone .html file.
 */
export async function exportStandaloneHtml(filename, engCode) {
  const res = await fetch('./js/eng-engine.js');
  let engineSrc = await res.text();
  // Strip ES module `export ` keywords so it runs cleanly inside a regular <script> tag
  engineSrc = engineSrc.replace(/^export\s+(?=(?:const|let|var|function|async\s+function|class)\b)/gm, '');

  const baseName = filename.split('/').pop().replace(/\.eng$/i, '') || 'eng-app';
  const safeTitle = baseName.replace(/[<>&"]/g, '');
  const encodedSource = JSON.stringify(engCode);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — Built with ENG</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #181a1f; color: #e6edf3; display: flex; flex-direction: column; min-height: 100vh; }
    header { padding: 12px 18px; background: #22262e; border-bottom: 1px solid #30363d; display: flex; justify-content: space-between; align-items: center; }
    h1 { margin: 0; font-size: 15px; }
    button { background: #238636; color: #fff; border: none; border-radius: 5px; padding: 6px 14px; font-weight: 600; cursor: pointer; }
    button:hover { background: #2ea043; }
    main { flex: 1; max-width: 780px; width: 100%; margin: 18px auto; padding: 0 16px; display: flex; flex-direction: column; gap: 14px; }
    canvas { width: 100%; max-width: 480px; height: auto; background: #0f172a; border-radius: 8px; border: 1px solid #30363d; display: none; }
    #out { background: #0d1117; border: 1px solid #30363d; border-radius: 8px; padding: 14px; min-height: 220px; font-family: ui-monospace, Consolas, monospace; font-size: 13.5px; line-height: 1.55; white-space: pre-wrap; }
    #ask-form { display: none; gap: 8px; }
    #ask-form input { flex: 1; padding: 8px 10px; border-radius: 5px; border: 1px solid #30363d; background: #0d1117; color: #fff; font-family: ui-monospace, monospace; }
    .err { color: #f85149; }
    footer { text-align: center; padding: 10px; font-size: 12px; color: #8b949e; }
  </style>
</head>
<body>
  <header>
    <h1>${safeTitle}</h1>
    <button id="btn-rerun">Run Again</button>
  </header>
  <main>
    <canvas id="canvas" width="480" height="240"></canvas>
    <div id="out"></div>
    <form id="ask-form">
      <input id="ask-input" type="text" autocomplete="off" placeholder="Type your answer..." />
      <button type="submit">Submit</button>
    </form>
  </main>
  <footer>Powered by ENG — The Plain-English Programming Language</footer>
  <script>
${engineSrc}

const ENG_SOURCE = ${encodedSource};
const outEl = document.getElementById('out');
const canvasEl = document.getElementById('canvas');
const askForm = document.getElementById('ask-form');
const askInput = document.getElementById('ask-input');
let pendingResolve = null;

function writeLine(text, isErr) {
  const d = document.createElement('div');
  if (isErr) d.className = 'err';
  d.textContent = text;
  outEl.appendChild(d);
}

function drawOp(op) {
  canvasEl.style.display = 'block';
  const ctx = canvasEl.getContext('2d');
  const { cmd, args } = op;
  if (cmd === 'clear') ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
  else if (cmd === 'background') { ctx.fillStyle = args.color; ctx.fillRect(0, 0, canvasEl.width, canvasEl.height); }
  else if (cmd === 'circle') { ctx.beginPath(); ctx.arc(args.x, args.y, args.size, 0, Math.PI * 2); ctx.fillStyle = args.color; ctx.fill(); }
  else if (cmd === 'rect') { ctx.fillStyle = args.color; ctx.fillRect(args.x, args.y, args.width, args.height); }
  else if (cmd === 'line') { ctx.beginPath(); ctx.moveTo(args.x1, args.y1); ctx.lineTo(args.x2, args.y2); ctx.strokeStyle = args.color; ctx.lineWidth = 3; ctx.stroke(); }
  else if (cmd === 'text') { ctx.fillStyle = args.color || '#fff'; ctx.font = '600 18px sans-serif'; ctx.fillText(args.text, args.x, args.y); }
}

askForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (pendingResolve) {
    const val = askInput.value;
    askInput.value = '';
    askForm.style.display = 'none';
    const r = pendingResolve;
    pendingResolve = null;
    r(val);
  }
});

let activeInterp = null;

async function runApp() {
  if (activeInterp) activeInterp.stop();
  outEl.innerHTML = '';
  canvasEl.style.display = 'none';
  try {
    activeInterp = await runSource(ENG_SOURCE, {
      outputFn: (m) => writeLine(m, false),
      canvasFn: drawOp,
      speakFn: (t) => { writeLine('[Speak] ' + t); if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(t)); },
      soundFn: () => {},
      storageSetFn: (k, v) => localStorage.setItem('eng_app_' + k, JSON.stringify(v)),
      storageGetFn: (k) => { const v = localStorage.getItem('eng_app_' + k); return v ? JSON.parse(v) : undefined; },
      inputFn: (promptText) => new Promise((resolve) => {
        writeLine(promptText);
        askForm.style.display = 'flex';
        askInput.focus();
        pendingResolve = resolve;
      }),
    });
    if (activeInterp.hasInteractiveGame()) {
      canvasEl.style.display = 'block';
      activeInterp.startGameLoops((err) => writeLine(err.formatFriendly ? err.formatFriendly() : String(err), true));
    }
  } catch (err) {
    writeLine(err.formatFriendly ? err.formatFriendly() : String(err), true);
  }
}

window.addEventListener('keydown', (e) => {
  if (activeInterp && activeInterp.hasInteractiveGame()) {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
    activeInterp.dispatchKey(e.key);
  }
});

canvasEl.addEventListener('click', (e) => {
  if (activeInterp && activeInterp.hasInteractiveGame()) {
    const rect = canvasEl.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvasEl.width / rect.width);
    const y = (e.clientY - rect.top) * (canvasEl.height / rect.height);
    activeInterp.dispatchCanvasClick(x, y);
  }
});

document.getElementById('btn-rerun').addEventListener('click', runApp);
runApp();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${baseName}.html`;
  a.click();
  URL.revokeObjectURL(a.href);
}
