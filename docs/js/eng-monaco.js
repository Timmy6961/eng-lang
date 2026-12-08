/**
 * Monaco Editor integration for the ENG Programming Language (.eng):
 * - Monarch syntax highlighting (full ENG grammar + Records, Canvas, Audio, Storage, Imports, Helpers)
 * - VS Code Dark+ and Light+ themes
 * - Language configuration (auto-indent after `:`, quotes, comments)
 * - IntelliSense autocomplete (keywords, snippets, file variables & actions)
 * - Hover documentation for ENG keywords
 * - Smart Quick-Fix CodeActionProvider (VS Code lightbulb for English-to-ENG fixes)
 */

import { getSmartFix } from './eng-engine.js';

const ENG_HOVER_DOCS = {
  remember: '**remember [that] `<name>` is `<value>`**\n\nSaves a value into a variable.\n```eng\nremember score is 0\nremember player is a record with name "Alex", health 100\n```',
  set: '**set `<name>` to `<value>`** *(or `set player\'s health to 85`)*\n\nCreates or updates a variable or record field.',
  let: '**let `<name>` be `<value>`**\n\nCreates or updates a variable.',
  create: '**create `<name>` as `<value>`**\n\nCreates a variable, list, or record.',
  say: '**say `<value>`** *(also: `print`, `show`, `display`)*\n\nPrints text or a value to the terminal. Supports `{variable}` interpolation inside quotes.',
  speak: '**speak `<text>`**\n\nReads text out loud using your browser\'s speech synthesizer.',
  play: '**play a `"<name>"` sound**\n\nPlays a synthesized sound effect (`"beep"`, `"chime"`, `"win"`, `"error"`, `"pop"`, `"laser"`, `"jump"`).',
  draw: '**draw a `"<color>"` circle/rectangle/line ...** or **draw text `"<msg>"` at `x, y`**\n\nDraws shapes and text on the live Canvas panel!',
  clear: '**clear the screen**\n\nClears the drawing Canvas.',
  save: '**save `<var>` to storage**\n\nSaves a variable persistently in browser storage so it survives reloads.',
  load: '**load `<var>` from storage**\n\nLoads a previously saved variable from storage.',
  use: '**use actions from `"<file.eng>"`** *(or `use "<file.eng>"`)*\n\nImports reusable actions and variables from another `.eng` file in your workspace.',
  sort: '**sort `<list>`**\n\nSorts a list in ascending order.',
  reverse: '**reverse `<list>`**\n\nReverses the order of items in a list.',
  length: '**length of `<list_or_text>`**\n\nReturns how many items are in a list or characters in text.',
  uppercase: '**uppercase of `<text>`**\n\nConverts text to ALL CAPS.',
  lowercase: '**lowercase of `<text>`**\n\nConverts text to lowercase.',
  ask: '**ask `"<question>"` and remember it as `<var>`**\n\nPrompts the user for input in the terminal and saves the answer.',
  add: '**add `<value>` to `<var>`**\n\nAdds a number to a numeric variable, or appends an item to a list.',
  increase: '**increase `<var>` by `<value>`**\n\nAdds `<value>` to `<var>`.',
  subtract: '**subtract `<value>` from `<var>`**\n\nSubtracts `<value>` from `<var>`.',
  decrease: '**decrease `<var>` by `<value>`**\n\nSubtracts `<value>` from `<var>`.',
  multiply: '**multiply `<var>` by `<value>`**\n\nMultiplies `<var>` by `<value>`.',
  divide: '**divide `<var>` by `<value>`**\n\nDivides `<var>` by `<value>`.',
  if: '**if `<condition>`:**\n\nRuns the indented block if the condition is true.',
  otherwise: '**otherwise:** / **otherwise if `<condition>`:**\n\nFallback branch for an `if` block.',
  repeat: '**repeat `<N>` times:** / **repeat while `<condition>`:**\n\nRepeats an indented block.',
  while: '**while `<condition>`:**\n\nRepeats an indented block while `<condition>` is true.',
  for: '**for each `<item>` in `<list>`:**\n\nLoops through every item in a list.',
  stop: '**stop loop** *(alias: `break`)*\n\nImmediately exits the current loop.',
  to: '**to `<action_name>` [with `<param1>` and `<param2>`]:**\n\nDefines a reusable custom action.',
  do: '**do `<action_name>` [with `<args>`]**\n\nRuns a custom action defined with `to ...:`.',
  give: '**give back `<value>`**\n\nReturns a value from a custom action.',
  wait: '**wait `<N>` seconds**\n\nPauses execution for `<N>` seconds.',
  pick: '**pick a random number from `<min>` to `<max>` as `<var>`**\n\nOr **pick a random item from `<list>` as `<var>`**.',
  get: '**get data from `"<url>"` as `<var>`**\n\nFetches JSON or text data from a URL.',
  start: '**start a web server on port `<port>`**\n\nStarts a web server (tested live in the Simulator tab!).',
  when: '**when someone visits `"/path"`:** or **when someone says `"hi"` in chat:**\n\nDefines a Web API route or Discord bot handler.',
  send: '**send back `<value>`**\n\nSends an HTTP response from inside a web route.',
  connect: '**connect to discord with token from environment `"DISCORD_TOKEN"`**\n\nConfigures a Discord bot (tested live in the Simulator tab!).',
  reply: '**reply with `<message>`**\n\nSends a chat reply from inside a Discord handler.',
};

export function registerEngLanguage(monaco) {
  if (monaco.languages.getLanguages().some((l) => l.id === 'eng')) {
    return;
  }

  monaco.languages.register({
    id: 'eng',
    extensions: ['.eng'],
    aliases: ['ENG', 'eng', 'Plain English'],
  });

  monaco.languages.setLanguageConfiguration('eng', {
    comments: { lineComment: '#' },
    brackets: [
      ['(', ')'],
      ['{', '}'],
    ],
    autoClosingPairs: [
      { open: '"', close: '"', notIn: ['string'] },
      { open: '(', close: ')' },
      { open: '{', close: '}' },
    ],
    surroundingPairs: [
      { open: '"', close: '"' },
      { open: '(', close: ')' },
      { open: '{', close: '}' },
    ],
    indentationRules: {
      increaseIndentPattern: /^.*:\s*(?:#.*)?$/,
      decreaseIndentPattern: /^\s*(?:otherwise(?:\s+if\b.*)?|else(?:\s+if\b.*)?)\s*:\s*$/i,
    },
  });

  monaco.languages.setMonarchTokensProvider('eng', {
    ignoreCase: true,
    defaultToken: '',
    tokenizer: {
      root: [
        [/#.*$/, 'comment'],
        [/^\s*note:.*$/, 'comment'],
        [/"/, { token: 'string.quote', bracket: '@open', next: '@string' }],
        [/\b\d+(?:\.\d+)?\b/, 'number'],
        [/\b(?:true|false|yes|no)\b/, 'constant.language'],

        // Power modules: Canvas, Audio, Storage, Imports, Web, Discord
        [
          /\b(?:get\s+data\s+from|start\s+(?:a\s+)?web\s+server\s+on\s+port|send\s+back|connect\s+to\s+discord\s+with\s+token\s+from\s+environment|connect\s+to\s+discord\s+with\s+token|reply\s+with|in\s+chat|clear\s+the\s+screen|clear\s+screen|set\s+(?:the\s+)?background\s+to|draw\s+text|draw|speak|play\s+sound|play|save|load|to\s+storage|from\s+storage|use\s+actions\s+from|use|import)\b/,
          'support.function',
        ],

        // Control keywords
        [
          /\b(?:when\s+the\s+user\s+presses|when\s+the\s+user\s+clicks(?:\s+the\s+canvas)?|when\s+someone\s+sends\s+a\s+message\s+starting\s+with|when\s+someone\s+visits|when\s+someone\s+says|otherwise\s+if|else\s+if|repeat\s+while|for\s+each|stop\s+the\s+loop|stop\s+loop|give\s+back|every|milliseconds?|if|otherwise|else|repeat|while|times?|break|return|when|to|do)\b/,
          'keyword.control',
        ],

        // Statement & helper keywords
        [
          /\b(?:remember\s+that|a\s+record\s+with|an\s+empty\s+record|length\s+of|how\s+many\s+items\s+(?:are\s+)?in|first\s+item\s+(?:of|in)|last\s+item\s+(?:of|in)|uppercase\s+of|lowercase\s+of|pick\s+a\s+random\s+number|pick\s+a\s+random\s+item|a\s+random\s+number|a\s+random\s+item|a\s+list\s+of|an\s+empty\s+list|and\s+remember\s+it\s+as|and\s+remember\s+as|pause\s+for|remember|set|let|create|add|increase|give|subtract|decrease|take|multiply|divide|say|print|show|display|ask|wait|seconds?|put|remove|sort|reverse)\b/,
          'keyword.statement',
        ],

        // Operators
        [
          /\b(?:is\s+equal\s+to|does\s+not\s+equal|is\s+greater\s+than|is\s+more\s+than|is\s+less\s+than|is\s+at\s+least|is\s+at\s+most|is\s+above|is\s+under|is\s+below|is\s+not|isn't|equals|contains|includes|and|or|not|is|be|to|as|by|from|in|into|with|between|at|width|height|size|radius|circle|rectangle|line|sound)\b/,
          'operator',
        ],

        [/[+\-*/%]/, 'operator'],
        [/[:.,()]/, 'delimiter'],
        [/[a-z_][a-z0-9_]*/, 'identifier'],
      ],

      string: [
        [/\\./, 'string.escape'],
        [/\{/, { token: 'delimiter.interpolation', next: '@interpolation' }],
        [/[^"\\{]+/, 'string'],
        [/"/, { token: 'string.quote', bracket: '@close', next: '@pop' }],
      ],

      interpolation: [
        [/\}/, { token: 'delimiter.interpolation', next: '@pop' }],
        [/[^}]+/, 'variable.interpolated'],
      ],
    },
  });

  monaco.editor.defineTheme('eng-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
      { token: 'string', foreground: 'CE9178' },
      { token: 'string.quote', foreground: 'CE9178' },
      { token: 'string.escape', foreground: 'D7BA7D' },
      { token: 'delimiter.interpolation', foreground: '569CD6', fontStyle: 'bold' },
      { token: 'variable.interpolated', foreground: '9CDCFE' },
      { token: 'number', foreground: 'B5CEA8' },
      { token: 'constant.language', foreground: '569CD6', fontStyle: 'bold' },
      { token: 'keyword.control', foreground: '569CD6', fontStyle: 'bold' },
      { token: 'keyword.statement', foreground: '4EC9B0' },
      { token: 'support.function', foreground: 'DCDCAA' },
      { token: 'operator', foreground: 'D4D4D4' },
      { token: 'identifier', foreground: '9CDCFE' },
      { token: 'delimiter', foreground: '808080' },
    ],
    colors: {
      'editor.background': '#1E1E1E',
      'editor.foreground': '#D4D4D4',
      'editorLineNumber.foreground': '#6E7681',
      'editorLineNumber.activeForeground': '#E1E4E8',
      'editor.lineHighlightBackground': '#282828',
      'editor.selectionBackground': '#264F78',
      'editorCursor.foreground': '#AEAFAD',
      'editorIndentGuide.background1': '#333333',
      'editorIndentGuide.activeBackground1': '#555555',
    },
  });

  monaco.editor.defineTheme('eng-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '008000', fontStyle: 'italic' },
      { token: 'string', foreground: 'A31515' },
      { token: 'string.quote', foreground: 'A31515' },
      { token: 'string.escape', foreground: 'EE0000' },
      { token: 'delimiter.interpolation', foreground: '0000FF', fontStyle: 'bold' },
      { token: 'variable.interpolated', foreground: '001080' },
      { token: 'number', foreground: '098658' },
      { token: 'constant.language', foreground: '0000FF', fontStyle: 'bold' },
      { token: 'keyword.control', foreground: '0000FF', fontStyle: 'bold' },
      { token: 'keyword.statement', foreground: '0070C1' },
      { token: 'support.function', foreground: '795E26' },
      { token: 'operator', foreground: '333333' },
      { token: 'identifier', foreground: '001080' },
      { token: 'delimiter', foreground: '555555' },
    ],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#1E1E1E',
      'editorLineNumber.foreground': '#858585',
      'editorLineNumber.activeForeground': '#1E1E1E',
      'editor.lineHighlightBackground': '#F3F4F6',
      'editor.selectionBackground': '#ADD6FF',
    },
  });

  // IntelliSense Completion Provider
  monaco.languages.registerCompletionItemProvider('eng', {
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const snippets = [
        { label: 'remember', insertText: 'remember ${1:name} is ${2:0}', detail: 'Define a variable' },
        { label: 'remember record', insertText: 'remember ${1:player} is a record with name "${2:Alex}", health ${3:100}', detail: 'Create a record/object' },
        { label: 'set', insertText: 'set ${1:name} to ${2:value}', detail: 'Set a variable or record field' },
        { label: 'create list', insertText: 'create ${1:items} as a list of "${2:apple}", "${3:banana}"', detail: 'Create a list' },
        { label: 'say', insertText: 'say "${1:Hello, world!}"', detail: 'Print output' },
        { label: 'speak', insertText: 'speak "${1:Hello from ENG!}"', detail: 'Speak text aloud' },
        { label: 'play sound', insertText: 'play a "${1:chime}" sound', detail: 'Play beep/chime/win/pop/laser/jump' },
        { label: 'draw circle', insertText: 'draw a "${1:dodgerblue}" circle at ${2:160}, ${3:100} with size ${4:40}', detail: 'Draw circle on Canvas' },
        { label: 'draw rectangle', insertText: 'draw a "${1:gold}" rectangle at ${2:40}, ${3:50} with width ${4:120} and height ${5:60}', detail: 'Draw rectangle on Canvas' },
        { label: 'draw text', insertText: 'draw text "${1:Hello!}" at ${2:40}, ${3:40} in "${4:white}"', detail: 'Draw text on Canvas' },
        { label: 'clear the screen', insertText: 'clear the screen', detail: 'Clear Canvas' },
        { label: 'set background', insertText: 'set background to "${1:#101820}"', detail: 'Fill Canvas background' },
        { label: 'save to storage', insertText: 'save ${1:score} to storage', detail: 'Persist variable' },
        { label: 'load from storage', insertText: 'load ${1:score} from storage', detail: 'Load variable from storage' },
        { label: 'use actions from', insertText: 'use actions from "${1:examples/helpers.eng}"', detail: 'Import another .eng file' },
        { label: 'length of', insertText: 'length of ${1:items}', detail: 'Count items or characters' },
        { label: 'uppercase of', insertText: 'uppercase of ${1:name}', detail: 'Convert text to UPPERCASE' },
        { label: 'lowercase of', insertText: 'lowercase of ${1:name}', detail: 'Convert text to lowercase' },
        { label: 'sort', insertText: 'sort ${1:items}', detail: 'Sort a list' },
        { label: 'reverse', insertText: 'reverse ${1:items}', detail: 'Reverse a list' },
        { label: 'ask', insertText: 'ask "${1:What is your name?}" and remember it as ${2:name}', detail: 'Ask user for input' },
        { label: 'if', insertText: 'if ${1:score} is greater than ${2:10}:\n    ${3:say "Nice!"}', detail: 'Conditional block' },
        { label: 'otherwise', insertText: 'otherwise:\n    ${1:say "Try again!"}', detail: 'Else branch' },
        { label: 'repeat times', insertText: 'repeat ${1:5} times:\n    ${2:say "Hello!"}', detail: 'Repeat N times' },
        { label: 'repeat while', insertText: 'repeat while ${1:count} is less than ${2:10}:\n    ${3:add 1 to count}', detail: 'While loop' },
        { label: 'for each', insertText: 'for each ${1:item} in ${2:items}:\n    ${3:say "{item}"}', detail: 'Loop over a list' },
        { label: 'to (action)', insertText: 'to ${1:greet} with ${2:person}:\n    ${3:say "Hello, {person}!"}', detail: 'Define custom action' },
        { label: 'do (call action)', insertText: 'do ${1:greet} with "${2:Alex}"', detail: 'Call custom action' },
        { label: 'give back', insertText: 'give back ${1:result}', detail: 'Return value from action' },
        { label: 'wait', insertText: 'wait ${1:1} seconds', detail: 'Pause execution' },
      ];

      const suggestions = snippets.map((s) => ({
        label: s.label,
        kind: monaco.languages.CompletionItemKind.Snippet,
        insertText: s.insertText,
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        detail: s.detail,
        range,
      }));

      const text = model.getValue();
      const vars = new Set();
      const varRegex = /\b(?:remember(?:\s+that)?|set|let|create)\s+([a-z_][a-z0-9_]*)\b|\bas\s+([a-z_][a-z0-9_]*)\b|\bfor\s+each\s+([a-z_][a-z0-9_]*)\b/gi;
      let match;
      while ((match = varRegex.exec(text)) !== null) {
        const name = (match[1] || match[2] || match[3]).toLowerCase();
        if (name && name !== 'a' && name !== 'an' && name !== 'the') vars.add(name);
      }
      for (const v of vars) {
        suggestions.push({
          label: v,
          kind: monaco.languages.CompletionItemKind.Variable,
          insertText: v,
          detail: 'Variable in this file',
          range,
        });
      }

      const actRegex = /^\s*to\s+([a-z_][a-z0-9_]*)/gim;
      while ((match = actRegex.exec(text)) !== null) {
        suggestions.push({
          label: match[1],
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: match[1],
          detail: 'Custom ENG action',
          range,
        });
      }

      return { suggestions };
    },
  });

  // Hover Documentation Provider
  monaco.languages.registerHoverProvider('eng', {
    provideHover(model, position) {
      const wordInfo = model.getWordAtPosition(position);
      if (!wordInfo) return null;
      const doc = ENG_HOVER_DOCS[wordInfo.word.toLowerCase()];
      if (!doc) return null;
      return {
        range: new monaco.Range(
          position.lineNumber,
          wordInfo.startColumn,
          position.lineNumber,
          wordInfo.endColumn
        ),
        contents: [{ value: doc }],
      };
    },
  });

  // Smart Quick-Fix Lightbulb CodeActionProvider
  monaco.languages.registerCodeActionProvider('eng', {
    provideCodeActions(model, range) {
      const lineNum = range.startLineNumber;
      const lineContent = model.getLineContent(lineNum);
      const fix = getSmartFix(lineContent);
      if (!fix) return { actions: [], dispose() {} };

      return {
        actions: [
          {
            title: fix.title,
            kind: 'quickfix',
            isPreferred: true,
            edit: {
              edits: [
                {
                  resource: model.uri,
                  textEdit: {
                    range: new monaco.Range(lineNum, 1, lineNum, lineContent.length + 1),
                    text: fix.replacement,
                  },
                },
              ],
            },
          },
        ],
        dispose() {},
      };
    },
  });
}
