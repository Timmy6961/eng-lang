/**
 * Monaco Editor integration for the ENG Programming Language (.eng):
 * - Monarch syntax highlighting (mirrors vscode-eng/syntaxes/eng.tmLanguage.json)
 * - VS Code Dark+ and Light+ themes
 * - Language configuration (auto-indent after `:`, quotes, comments)
 * - IntelliSense autocomplete (keywords, snippets, file variables & actions)
 * - Hover documentation for ENG keywords
 */

const ENG_HOVER_DOCS = {
  remember: '**remember [that] `<name>` is `<value>`**\n\nSaves a value into a variable.\n```eng\nremember score is 0\nremember that name is "Alex"\n```',
  set: '**set `<name>` to `<value>`**\n\nCreates or updates a variable.\n```eng\nset total to price + tax\n```',
  let: '**let `<name>` be `<value>`**\n\nCreates or updates a variable.\n```eng\nlet greeting be "Hello!"\n```',
  create: '**create `<name>` as `<value>`**\n\nCreates a variable or list.\n```eng\ncreate fruits as a list of "apple", "banana"\n```',
  say: '**say `<value>`** *(also: `print`, `show`, `display`)*\n\nPrints text or a value to the terminal. Supports `{variable}` interpolation inside quotes.\n```eng\nsay "Hello, {name}!"\n```',
  print: '**print `<value>`**\n\nAlias for `say`. Displays a value in the terminal.',
  show: '**show `<value>`**\n\nAlias for `say`. Displays a value in the terminal.',
  display: '**display `<value>`**\n\nAlias for `say`. Displays a value in the terminal.',
  ask: '**ask `"<question>"` and remember it as `<var>`**\n\nPrompts the user for input in the terminal and saves the answer. Numbers are converted automatically.',
  add: '**add `<value>` to `<var>`**\n\nAdds a number to a numeric variable, or appends an item to a list.',
  increase: '**increase `<var>` by `<value>`**\n\nAdds `<value>` to `<var>`.',
  subtract: '**subtract `<value>` from `<var>`**\n\nSubtracts `<value>` from `<var>`.',
  decrease: '**decrease `<var>` by `<value>`**\n\nSubtracts `<value>` from `<var>`.',
  multiply: '**multiply `<var>` by `<value>`**\n\nMultiplies `<var>` by `<value>`.',
  divide: '**divide `<var>` by `<value>`**\n\nDivides `<var>` by `<value>`.',
  if: '**if `<condition>`:**\n\nRuns the indented block if the condition is true. Follow with `otherwise if ...:` or `otherwise:`.',
  otherwise: '**otherwise:** / **otherwise if `<condition>`:**\n\nFallback branch for an `if` block (alias: `else` / `else if`).',
  repeat: '**repeat `<N>` times:** / **repeat while `<condition>`:**\n\nRepeats an indented block a set number of times or while a condition stays true.',
  while: '**while `<condition>`:**\n\nRepeats an indented block while `<condition>` is true.',
  for: '**for each `<item>` in `<list>`:**\n\nLoops through every item in a list.',
  stop: '**stop loop** *(alias: `break`)*\n\nImmediately exits the current loop.',
  to: '**to `<action_name>` [with `<param1>` and `<param2>`]:**\n\nDefines a reusable custom action (function).',
  do: '**do `<action_name>` [with `<args>`]**\n\nRuns a custom action defined with `to ...:`.',
  give: '**give back `<value>`** *(or `give <var> <amount>`)*\n\nReturns a value from a custom action, or adds an amount to a variable.',
  wait: '**wait `<N>` seconds** *(alias: `pause for <N> seconds`)*\n\nPauses program execution for `<N>` seconds.',
  pick: '**pick a random number from `<min>` to `<max>` as `<var>`**\n\nOr **pick a random item from `<list>` as `<var>`**.',
  put: '**put `<item>` in `<list>`**\n\nAppends an item to a list.',
  remove: '**remove `<item>` from `<list>`**\n\nRemoves the first matching item from a list.',
  get: '**get data from `"<url>"` as `<var>`**\n\nFetches JSON or text data from a URL and stores it in `<var>`. Access fields with `{var.field}` or `{var\'s field}`.',
  start: '**start a web server on port `<port>`**\n\nStarts a web server (tested live in the IDE Simulator tab!).',
  when: '**when someone visits `"/path"`:** or **when someone says `"hi"` in chat:**\n\nDefines a Web API route or Discord bot message handler.',
  send: '**send back `<value>`**\n\nSends an HTTP response from inside a `when someone visits` block.',
  connect: '**connect to discord with token from environment `"DISCORD_TOKEN"`**\n\nConfigures a Discord bot (tested live in the IDE Simulator tab!).',
  reply: '**reply with `<message>`**\n\nSends a chat reply from inside a Discord message handler.',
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

  // Language configuration (brackets, comments, auto-indentation after `:`)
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

  // Monarch tokenizer matching vscode-eng/syntaxes/eng.tmLanguage.json
  monaco.languages.setMonarchTokensProvider('eng', {
    ignoreCase: true,
    defaultToken: '',
    tokenizer: {
      root: [
        // Comments
        [/#.*$/, 'comment'],
        [/^\s*note:.*$/, 'comment'],

        // Strings with {interpolation}
        [/"/, { token: 'string.quote', bracket: '@open', next: '@string' }],

        // Numbers
        [/\b\d+(?:\.\d+)?\b/, 'number'],

        // Booleans
        [/\b(?:true|false|yes|no)\b/, 'constant.language'],

        // Power module multi-word keywords
        [
          /\b(?:get\s+data\s+from|start\s+(?:a\s+)?web\s+server\s+on\s+port|send\s+back|connect\s+to\s+discord\s+with\s+token\s+from\s+environment|connect\s+to\s+discord\s+with\s+token|reply\s+with|in\s+chat)\b/,
          'support.function',
        ],

        // Control keywords
        [
          /\b(?:when\s+someone\s+sends\s+a\s+message\s+starting\s+with|when\s+someone\s+visits|when\s+someone\s+says|otherwise\s+if|else\s+if|repeat\s+while|for\s+each|stop\s+the\s+loop|stop\s+loop|give\s+back|if|otherwise|else|repeat|while|times?|break|return|when|to|do)\b/,
          'keyword.control',
        ],

        // Action / statement keywords
        [
          /\b(?:remember\s+that|pick\s+a\s+random\s+number|pick\s+a\s+random\s+item|a\s+random\s+number|a\s+random\s+item|a\s+list\s+of|an\s+empty\s+list|and\s+remember\s+it\s+as|and\s+remember\s+as|pause\s+for|remember|set|let|create|add|increase|give|subtract|decrease|take|multiply|divide|say|print|show|display|ask|wait|seconds?|put|remove)\b/,
          'keyword.statement',
        ],

        // Comparison & word operators
        [
          /\b(?:is\s+equal\s+to|does\s+not\s+equal|is\s+greater\s+than|is\s+more\s+than|is\s+less\s+than|is\s+at\s+least|is\s+at\s+most|is\s+above|is\s+under|is\s+below|is\s+not|isn't|equals|contains|includes|and|or|not|is|be|to|as|by|from|in|into|with|between)\b/,
          'operator',
        ],

        // Symbolic operators
        [/[+\-*/%]/, 'operator'],

        // Punctuation
        [/[:.,()]/, 'delimiter'],

        // Identifiers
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

  // VS Code Dark+ theme tailored for ENG (no purple-on-dark cliché — crisp VS Code Dark+ palette)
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

  // VS Code Light+ theme tailored for ENG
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
        { label: 'set', insertText: 'set ${1:name} to ${2:value}', detail: 'Set a variable' },
        { label: 'let', insertText: 'let ${1:name} be ${2:value}', detail: 'Define a variable' },
        { label: 'create list', insertText: 'create ${1:items} as a list of "${2:apple}", "${3:banana}"', detail: 'Create a list' },
        { label: 'say', insertText: 'say "${1:Hello, world!}"', detail: 'Print output to terminal' },
        { label: 'ask', insertText: 'ask "${1:What is your name?}" and remember it as ${2:name}', detail: 'Ask user for input' },
        { label: 'add', insertText: 'add ${1:1} to ${2:score}', detail: 'Add number or append to list' },
        { label: 'subtract', insertText: 'subtract ${1:1} from ${2:score}', detail: 'Subtract from a number' },
        { label: 'multiply', insertText: 'multiply ${1:score} by ${2:2}', detail: 'Multiply a variable' },
        { label: 'divide', insertText: 'divide ${1:score} by ${2:2}', detail: 'Divide a variable' },
        { label: 'pick random number', insertText: 'pick a random number from ${1:1} to ${2:10} as ${3:guess}', detail: 'Pick random integer' },
        { label: 'pick random item', insertText: 'pick a random item from ${1:items} as ${2:chosen}', detail: 'Pick random list item' },
        { label: 'if', insertText: 'if ${1:score} is greater than ${2:10}:\n    ${3:say "Nice!"}', detail: 'Conditional block' },
        { label: 'otherwise if', insertText: 'otherwise if ${1:score} is at least ${2:5}:\n    ${3:say "Good!"}', detail: 'Else-if branch' },
        { label: 'otherwise', insertText: 'otherwise:\n    ${1:say "Try again!"}', detail: 'Else branch' },
        { label: 'repeat times', insertText: 'repeat ${1:5} times:\n    ${2:say "Hello!"}', detail: 'Repeat N times' },
        { label: 'repeat while', insertText: 'repeat while ${1:count} is less than ${2:10}:\n    ${3:add 1 to count}', detail: 'While loop' },
        { label: 'for each', insertText: 'for each ${1:item} in ${2:items}:\n    ${3:say "{item}"}', detail: 'Loop over a list' },
        { label: 'stop loop', insertText: 'stop loop', detail: 'Break out of loop' },
        { label: 'to (action)', insertText: 'to ${1:greet} with ${2:person}:\n    ${3:say "Hello, {person}!"}', detail: 'Define custom action' },
        { label: 'do (call action)', insertText: 'do ${1:greet} with "${2:Alex}"', detail: 'Call custom action' },
        { label: 'give back', insertText: 'give back ${1:result}', detail: 'Return value from action' },
        { label: 'wait', insertText: 'wait ${1:1} seconds', detail: 'Pause execution' },
        { label: 'get data from', insertText: 'get data from "${1:https://api.example.com/data}" as ${2:data}', detail: 'Fetch JSON from URL' },
        { label: 'start web server', insertText: 'start a web server on port ${1:8080}\n\nwhen someone visits "/":\n    send back "${2:Hello from ENG!}"', detail: 'Create a Web API' },
        { label: 'when someone visits', insertText: 'when someone visits "${1:/hello/{name}}":\n    send back "${2:Hello, {name}!}"', detail: 'Define a web route' },
        { label: 'connect to discord', insertText: 'connect to discord with token from environment "${1:DISCORD_TOKEN}"', detail: 'Connect a Discord bot' },
        { label: 'when someone says', insertText: 'when someone says "${1:ping}" in chat:\n    reply with "${2:Pong, {author}!}"', detail: 'Discord exact trigger' },
      ];

      const suggestions = snippets.map((s) => ({
        label: s.label,
        kind: monaco.languages.CompletionItemKind.Snippet,
        insertText: s.insertText,
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        detail: s.detail,
        range,
      }));

      // Scan current file for defined variables & actions to offer as completions
      const text = model.getValue();
      const vars = new Set();
      const varRegex = /\b(?:remember(?:\s+that)?|set|let|create)\s+([a-z_][a-z0-9_]*)\b|\bas\s+([a-z_][a-z0-9_]*)\b|\bfor\s+each\s+([a-z_][a-z0-9_]*)\b/gi;
      let match;
      while ((match = varRegex.exec(text)) !== null) {
        const name = (match[1] || match[2] || match[3]).toLowerCase();
        if (name && name !== 'a' && name !== 'an') vars.add(name);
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
}
