/**
 * ENG Programming Language — Client-Side Engine (Parser, AST, Async Interpreter)
 * Supports:
 * - Variables, Math, Lists, Records/Dictionaries, Text & List Helpers
 * - Conditionals, Loops, Custom Actions, Multi-File Imports (`use ...`)
 * - Canvas Drawing (`draw ...`, `clear the screen`, `set background to ...`)
 * - Speech & Synthesized Sound (`speak ...`, `play a "..." sound`)
 * - Persistent Storage (`save ... to storage`, `load ... from storage`)
 * - Web API & Discord Bot simulation
 * - Step-by-Step Debugger hook (`onBeforeStatement`)
 * - Smart English-to-ENG Quick-Fix suggestions (`getSmartFix`)
 */

export const CANONICAL_EXAMPLES = [
  'remember score is 0',
  'set name to "Alice"',
  'let total be price + tax',
  'create items as a list of "apple", "banana"',
  'remember player is a record with name "Alex", health 100',
  'set player\'s health to 85',
  'add 5 to score',
  'increase score by 1',
  'subtract 2 from score',
  'decrease score by 1',
  'multiply score by 2',
  'divide score by 2',
  'pick a random number from 1 to 10 as guess',
  'say "Hello, {name}!"',
  'speak "Hello, {name}!"',
  'play a "chime" sound',
  'ask "What is your name?" and remember it as name',
  'wait 2 seconds',
  'put "cherry" in items',
  'remove "apple" from items',
  'sort items',
  'reverse items',
  'set count to length of items',
  'pick a random item from items as fruit',
  'for each fruit in items:',
  'if score is greater than 10:',
  'otherwise if score is 10:',
  'otherwise:',
  'repeat 5 times:',
  'repeat while score is less than 10:',
  'stop loop',
  'to greet with name:',
  'give back total',
  'do greet with "Alice"',
  'use actions from "helpers.eng"',
  'draw a "blue" circle at 150, 100 with size 40',
  'draw a "gold" rectangle at 20, 50 with width 120 and height 60',
  'draw text "Hello!" at 40, 40',
  'clear the screen',
  'save score to storage',
  'load score from storage',
  'get data from "https://example.com/api" as data',
  'start a web server on port 8080',
  'when someone visits "/hello/{name}":',
  'send back "Hello, {name}!"',
  'connect to discord with token from environment "DISCORD_TOKEN"',
  'when someone says "ping" in chat:',
  'when someone sends a message starting with "!hello" in chat:',
  'reply with "Pong!"',
];

const KEYWORD_HINTS = {
  remember: ['remember score is 0', 'remember player is a record with name "Alex", health 100'],
  set: ['set score to 10', "set player's health to 85"],
  let: ['let score be 10', 'let name be "Alice"'],
  create: ['create score as 0', 'create fruits as a list of "apple", "banana"'],
  add: ['add 5 to score', 'add "cherry" to fruits'],
  increase: ['increase score by 1'],
  give: ['give score 5', 'give back result'],
  subtract: ['subtract 2 from score'],
  decrease: ['decrease score by 1'],
  take: ['take 2 from score'],
  multiply: ['multiply score by 2'],
  divide: ['divide score by 2'],
  pick: [
    'pick a random number from 1 to 10 as number',
    'pick a random item from fruits as fruit',
  ],
  say: ['say "Hello, world!"', 'say "Your score is {score}"'],
  print: ['print "Hello, world!"'],
  show: ['show "Hello, world!"'],
  display: ['display "Hello, world!"'],
  speak: ['speak "Hello, {name}!"'],
  play: ['play a "chime" sound', 'play sound "win"'],
  ask: ['ask "What is your name?" and remember it as name', 'ask "Age?" as age'],
  wait: ['wait 2 seconds'],
  pause: ['pause for 2 seconds'],
  put: ['put "cherry" in fruits'],
  remove: ['remove "apple" from fruits'],
  sort: ['sort fruits'],
  reverse: ['reverse fruits'],
  for: ['for each item in fruits:'],
  if: ['if score is greater than 10:', 'if name is "Alice":'],
  otherwise: ['otherwise:', 'otherwise if score is 5:'],
  else: ['else:', 'else if score is 5:'],
  repeat: ['repeat 5 times:', 'repeat while score is less than 10:'],
  while: ['while score is less than 10:'],
  stop: ['stop loop'],
  to: ['to greet:', 'to add_numbers with a and b:'],
  do: ['do greet', 'do greet with "Alice"'],
  use: ['use actions from "helpers.eng"', 'use "helpers.eng"'],
  import: ['use actions from "helpers.eng"'],
  draw: [
    'draw a "blue" circle at 150, 100 with size 40',
    'draw a "gold" rectangle at 20, 50 with width 120 and height 60',
    'draw text "Hello!" at 40, 40',
  ],
  clear: ['clear the screen'],
  save: ['save score to storage'],
  load: ['load score from storage'],
  get: ['get data from "https://example.com/api" as data'],
  start: ['start a web server on port 8080'],
  when: [
    'when someone visits "/hello/{name}":',
    'when someone says "hi" in chat:',
  ],
  send: ['send back "Hello!"'],
  connect: [
    'connect to discord with token "YOUR_TOKEN"',
    'connect to discord with token from environment "DISCORD_TOKEN"',
  ],
  reply: ['reply with "Hello there!"'],
};

function similarity(a, b) {
  if (!a || !b) return 0;
  const setA = new Set(a.split(/\s+/));
  const setB = new Set(b.split(/\s+/));
  let overlap = 0;
  for (const w of setA) {
    if (setB.has(w)) overlap++;
  }
  return (2 * overlap) / (setA.size + setB.size);
}

export function suggestPhrasings(line, limit = 3) {
  const cleaned = (line || '').trim().toLowerCase();
  if (!cleaned) return [];
  const firstWord = cleaned.split(/\s+/)[0];
  if (KEYWORD_HINTS[firstWord]) {
    return KEYWORD_HINTS[firstWord].slice(0, limit);
  }
  const scored = CANONICAL_EXAMPLES
    .map((ex) => ({ ex, score: similarity(cleaned, ex.toLowerCase()) }))
    .filter((item) => item.score > 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.ex);
  return scored.length > 0 ? scored : CANONICAL_EXAMPLES.slice(0, limit);
}

/**
 * English-to-ENG Smart Quick-Fix detector for common natural-English or code-style mistakes.
 * Returns { title, replacement } or null.
 */
export function getSmartFix(rawLine) {
  if (!rawLine) return null;
  const indentMatch = rawLine.match(/^(\s*)/);
  const indent = indentMatch ? indentMatch[1] : '';
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  let m;

  // `x = 10` or `var x = 10` -> `remember x is 10`
  m = trimmed.match(/^(?:(?:var|let|const)\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+?);?$/);
  if (m) {
    return {
      title: `Rewrite as ENG: remember ${m[1]} is ${m[2]}`,
      replacement: `${indent}remember ${m[1]} is ${m[2]}`,
    };
  }

  // `make score equal to 5` / `make name be "Alex"`
  m = trimmed.match(/^make\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+(?:equal\s+to|equals|be|is|=)\s+(.+)$/i);
  if (m) {
    return {
      title: `Rewrite as ENG: set ${m[1]} to ${m[2]}`,
      replacement: `${indent}set ${m[1]} to ${m[2]}`,
    };
  }

  // `print out "hello"` / `echo "hello"` / `console.log("hello")`
  m = trimmed.match(/^(?:print\s+out|echo|output|write)\s+(.+)$/i);
  if (m) {
    return {
      title: `Rewrite as ENG: say ${m[1]}`,
      replacement: `${indent}say ${m[1]}`,
    };
  }
  m = trimmed.match(/^console\.log\((.+)\);?$/i);
  if (m) {
    return {
      title: `Rewrite as ENG: say ${m[1]}`,
      replacement: `${indent}say ${m[1]}`,
    };
  }

  // `for x in items:` -> `for each x in items:`
  m = trimmed.match(/^for\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+in\s+(.+?):?$/i);
  if (m && m[1].toLowerCase() !== 'each') {
    return {
      title: `Rewrite as ENG: for each ${m[1]} in ${m[2]}:`,
      replacement: `${indent}for each ${m[1]} in ${m[2]}:`,
    };
  }

  // Symbolic comparisons in `if` / `while`: ==, !=, >=, <=, >, <
  if (/^(?:if|otherwise\s+if|else\s+if|while|repeat\s+while)\s+/i.test(trimmed)) {
    let fixed = trimmed
      .replace(/\s*==\s*/g, ' is ')
      .replace(/\s*!=\s*/g, ' is not ')
      .replace(/\s*>=\s*/g, ' is at least ')
      .replace(/\s*<=\s*/g, ' is at most ')
      .replace(/\s*>\s*/g, ' is greater than ')
      .replace(/\s*<\s*/g, ' is less than ');
    if (!fixed.endsWith(':')) fixed += ':';
    if (fixed !== trimmed) {
      return {
        title: `Rewrite as ENG: ${fixed}`,
        replacement: `${indent}${fixed}`,
      };
    }
  }

  // Missing colon on block header (`otherwise`, `else`, `repeat 5 times`)
  if (/^(?:otherwise|else|repeat\s+.+\s+times?|to\s+[a-z_][a-z0-9_]*(?:\s+with\s+.+)?)$/i.test(trimmed)) {
    return {
      title: `Add missing colon: ${trimmed}:`,
      replacement: `${indent}${trimmed}:`,
    };
  }

  // `say Hello world` (forgot quotes around multi-word text)
  m = trimmed.match(/^(say|print|show|display|speak)\s+([^"]+)$/i);
  if (m && /\s/.test(m[2].trim()) && !/[+\-*/%]/.test(m[2])) {
    return {
      title: `Wrap text in quotes: ${m[1]} "${m[2].trim()}"`,
      replacement: `${indent}${m[1]} "${m[2].trim()}"`,
    };
  }

  return null;
}

// ---------------------------------------------------------------------------
// Error Classes
// ---------------------------------------------------------------------------

export class EngError extends Error {
  constructor(message, { lineNumber = null, sourceLine = null, suggestions = [] } = {}) {
    super(message);
    this.name = 'EngError';
    this.engMessage = message;
    this.lineNumber = lineNumber;
    this.sourceLine = sourceLine;
    this.suggestions = Array.isArray(suggestions) ? [...suggestions] : [];
  }

  formatFriendly() {
    const parts = [];
    if (this.lineNumber != null) {
      parts.push(`Oops! There's a problem on line ${this.lineNumber}:`);
    } else {
      parts.push('Oops! Something went wrong:');
    }
    if (this.sourceLine != null) {
      parts.push(`  > ${this.sourceLine.trim()}`);
    }
    parts.push(`  ${this.engMessage}`);
    if (this.suggestions.length > 0) {
      parts.push('  Try something like:');
      for (const s of this.suggestions) {
        parts.push(`    - ${s}`);
      }
    }
    return parts.join('\n');
  }
}

export class EngSyntaxError extends EngError {
  constructor(message, opts = {}) {
    super(message, opts);
    this.name = 'EngSyntaxError';
  }
}

export class EngRuntimeError extends EngError {
  constructor(message, opts = {}) {
    super(message, opts);
    this.name = 'EngRuntimeError';
  }
}

export class EngStopSignal extends Error {
  constructor() {
    super('Execution stopped');
    this.name = 'EngStopSignal';
  }
}

// ---------------------------------------------------------------------------
// Parser Helpers
// ---------------------------------------------------------------------------

const IDENT = '[a-z_][a-z0-9_]*';
const IDENT_FULL = /^[a-z_][a-z0-9_]*$/;
const STR_TOKEN = '__str(\\d+)__';
const STR_TOKEN_FULL = /^__str(\d+)__$/;

const COMPARISON_OPS = [
  ['is equal to', '=='],
  ['does not equal', '!='],
  ['is greater than', '>'],
  ['is more than', '>'],
  ['is less than', '<'],
  ['is at least', '>='],
  ['is at most', '<='],
  ['is above', '>'],
  ['is under', '<'],
  ['is below', '<'],
  ['is not', '!='],
  ["isn't", '!='],
  ['equals', '=='],
  ['contains', 'contains'],
  ['includes', 'contains'],
  ['is', '=='],
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function maskStrings(text) {
  const strings = [];
  let out = '';
  let i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      let buf = '';
      let closed = false;
      while (j < n) {
        const c = text[j];
        if (c === '\\' && j + 1 < n) {
          const nxt = text[j + 1];
          if (nxt === '"') buf += '"';
          else if (nxt === 'n') buf += '\n';
          else if (nxt === 't') buf += '\t';
          else if (nxt === '\\') buf += '\\';
          else buf += '\\' + nxt;
          j += 2;
          continue;
        }
        if (c === '"') {
          closed = true;
          j += 1;
          break;
        }
        buf += c;
        j += 1;
      }
      if (!closed) {
        throw new EngSyntaxError(
          'It looks like you started a text quote (") and forgot to close it with another ".',
          { sourceLine: text, suggestions: ['say "Hello, world!"'] }
        );
      }
      const idx = strings.length;
      strings.push(buf);
      out += `__str${idx}__`;
      i = j;
    } else {
      out += ch;
      i += 1;
    }
  }
  return [out, strings];
}

export function stripInlineComment(line) {
  let inQuotes = false;
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === '\\' && inQuotes && i + 1 < line.length) {
      i += 2;
      continue;
    }
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === '#' && !inQuotes) {
      return line.slice(0, i);
    }
    i += 1;
  }
  return line;
}

export function stripTrailingPeriod(maskedLower) {
  const stripped = maskedLower.trimEnd();
  if (stripped.endsWith('.') && !stripped.endsWith('..')) {
    return stripped.slice(0, -1).trimEnd();
  }
  return stripped;
}

export function splitTopLevel(text, separatorPattern) {
  const parts = [];
  let depth = 0;
  let last = 0;
  let i = 0;
  const regex = new RegExp(separatorPattern, 'y');
  while (i < text.length) {
    const ch = text[i];
    if (ch === '(') {
      depth += 1;
      i += 1;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
      i += 1;
    } else if (depth === 0) {
      regex.lastIndex = i;
      const m = regex.exec(text);
      if (m) {
        parts.push(text.slice(last, i).trim());
        i = regex.lastIndex;
        last = i;
        continue;
      }
      i += 1;
    } else {
      i += 1;
    }
  }
  parts.push(text.slice(last).trim());
  return parts;
}

export function findTopLevelOp(text, ops, rightToLeft = true) {
  let depth = 0;
  const positions = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0 && ops.has(ch)) {
      if (ch === '-' || ch === '+') {
        const prev = text.slice(0, i).trimEnd();
        if (!prev || ['(', '+', '-', '*', '/', '%'].includes(prev[prev.length - 1])) {
          continue;
        }
      }
      positions.push([i, ch]);
    }
  }
  if (positions.length === 0) return null;
  return rightToLeft ? positions[positions.length - 1] : positions[0];
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

export class EngParser {
  constructor() {
    this._knownActions = new Set();
  }

  parse(source, extraActions = new Set()) {
    const lines = this._preprocess(source);
    this._knownActions = new Set([...this._prescanActions(lines), ...extraActions]);
    const [stmts, nextIdx] = this._parseBlock(lines, 0, 0);
    if (nextIdx < lines.length) {
      const extra = lines[nextIdx];
      throw new EngSyntaxError(
        'Unexpected indentation here. Make sure your lines line up cleanly.',
        { lineNumber: extra.lineNum, sourceLine: extra.raw }
      );
    }
    return { type: 'Program', line: 1, raw: source, statements: stmts };
  }

  _preprocess(source) {
    const result = [];
    const rawLines = source.split(/\r?\n/);
    for (let idx = 0; idx < rawLines.length; idx++) {
      const rawLine = rawLines[idx];
      const expanded = rawLine.replace(/\t/g, '    ');
      const withoutComment = stripInlineComment(expanded);
      const stripped = withoutComment.trim();
      if (!stripped) continue;
      if (stripped.toLowerCase().startsWith('note:')) continue;
      const indent = withoutComment.length - withoutComment.trimStart().length;
      result.push({ indent, lineNum: idx + 1, raw: rawLine, content: stripped });
    }
    return result;
  }

  _prescanActions(lines) {
    const actions = new Set();
    for (const ln of lines) {
      const low = ln.content.toLowerCase().trim();
      const m = low.match(/^to\s+([a-z_][a-z0-9_]*)(?:\s+with\s+.+)?\s*:$/);
      if (m) actions.add(m[1]);
    }
    return actions;
  }

  _parseBlock(lines, start, expectedIndent) {
    const statements = [];
    let i = start;
    const n = lines.length;
    while (i < n) {
      const ln = lines[i];
      if (ln.indent < expectedIndent) break;
      if (ln.indent > expectedIndent) {
        throw new EngSyntaxError(
          `This line is indented too far (expected ${expectedIndent} spaces, got ${ln.indent}).`,
          { lineNumber: ln.lineNum, sourceLine: ln.raw }
        );
      }
      const [stmt, nextI] = this._parseStatementAt(lines, i, expectedIndent);
      statements.push(stmt);
      i = nextI;
    }
    return [statements, i];
  }

  _parseChildBlock(lines, headerIdx, parentIndent) {
    const header = lines[headerIdx];
    const nextIdx = headerIdx + 1;
    if (nextIdx >= lines.length || lines[nextIdx].indent <= parentIndent) {
      throw new EngSyntaxError(
        "This line ends with ':', so the next line needs to be indented (use 4 spaces).",
        { lineNumber: header.lineNum, sourceLine: header.raw }
      );
    }
    const childIndent = lines[nextIdx].indent;
    return this._parseBlock(lines, nextIdx, childIndent);
  }

  _maskLine(ln) {
    try {
      return maskStrings(ln.content);
    } catch (err) {
      if (err instanceof EngSyntaxError) {
        err.lineNumber = ln.lineNum;
        err.sourceLine = ln.raw;
      }
      throw err;
    }
  }

  _parseStatementAt(lines, idx, indent) {
    const ln = lines[idx];
    const [masked, strings] = this._maskLine(ln);
    const low = masked.toLowerCase().trim();
    if (low.endsWith(':')) {
      return this._parseBlockHeader(lines, idx, indent, low, strings);
    }
    const stmt = this._parseSimpleStatement(low, strings, ln.lineNum, ln.raw);
    return [stmt, idx + 1];
  }

  _parseBlockHeader(lines, idx, indent, low, strings) {
    const ln = lines[idx];
    const headerBody = low.slice(0, -1).trim();
    let m;

    // 1. IF / OTHERWISE IF / OTHERWISE
    m = headerBody.match(/^if\s+(.+)$/);
    if (m) {
      const cond = this._parseCondition(m[1], strings, ln.lineNum, ln.raw);
      let [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      const branches = [{ condition: cond, body, line: ln.lineNum }];

      while (nextIdx < lines.length && lines[nextIdx].indent === indent) {
        const nxt = lines[nextIdx];
        const [nxtMasked, nxtStrings] = this._maskLine(nxt);
        const nxtLow = nxtMasked.toLowerCase().trim();
        if (!nxtLow.endsWith(':')) break;
        const nxtHeader = nxtLow.slice(0, -1).trim();

        const mElif = nxtHeader.match(/^(?:otherwise\s+if|else\s+if)\s+(.+)$/);
        if (mElif) {
          const elifCond = this._parseCondition(mElif[1], nxtStrings, nxt.lineNum, nxt.raw);
          const [elifBody, afterElif] = this._parseChildBlock(lines, nextIdx, indent);
          branches.push({ condition: elifCond, body: elifBody, line: nxt.lineNum });
          nextIdx = afterElif;
          continue;
        }

        if (nxtHeader === 'otherwise' || nxtHeader === 'else') {
          const [elseBody, afterElse] = this._parseChildBlock(lines, nextIdx, indent);
          branches.push({ condition: null, body: elseBody, line: nxt.lineNum });
          nextIdx = afterElse;
          break;
        }
        break;
      }
      return [{ type: 'IfStmt', line: ln.lineNum, raw: ln.raw, branches }, nextIdx];
    }

    if (/^(?:otherwise(?:\s+if\s+.+)?|else(?:\s+if\s+.+)?)$/.test(headerBody)) {
      throw new EngSyntaxError(
        'Found "otherwise" / "else" without a matching "if" right before it.',
        {
          lineNumber: ln.lineNum,
          sourceLine: ln.raw,
          suggestions: ['if score is greater than 10:', 'otherwise:'],
        }
      );
    }

    // 2. REPEAT N TIMES
    m = headerBody.match(/^repeat\s+(.+?)\s+times?$/);
    if (m) {
      const countExpr = this._parseExpr(m[1], strings, ln.lineNum, ln.raw);
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [{ type: 'RepeatTimesStmt', line: ln.lineNum, raw: ln.raw, count: countExpr, body }, nextIdx];
    }

    // 3. REPEAT WHILE / WHILE
    m = headerBody.match(/^(?:repeat\s+while|while)\s+(.+)$/);
    if (m) {
      const cond = this._parseCondition(m[1], strings, ln.lineNum, ln.raw);
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [{ type: 'WhileStmt', line: ln.lineNum, raw: ln.raw, condition: cond, body }, nextIdx];
    }

    // 4. FOR EACH <item> IN <list>
    m = headerBody.match(new RegExp(`^for\\s+each\\s+(${IDENT})\\s+in\\s+(.+)$`));
    if (m) {
      const itemVar = m[1];
      const coll = this._parseExpr(m[2], strings, ln.lineNum, ln.raw);
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [{ type: 'ForEachStmt', line: ln.lineNum, raw: ln.raw, itemVar, collection: coll, body }, nextIdx];
    }

    // 5. CUSTOM ACTION: to <name> [with <params>]
    m = headerBody.match(new RegExp(`^to\\s+(${IDENT})(?:\\s+with\\s+(.+))?$`));
    if (m) {
      const actionName = m[1];
      const paramsRaw = m[2];
      const params = [];
      if (paramsRaw) {
        const rawParts = splitTopLevel(paramsRaw, '(?:,\\s*and\\s+|,\\s*|\\s+and\\s+)');
        for (const rawP of rawParts) {
          const p = rawP.trim();
          if (!IDENT_FULL.test(p)) {
            throw new EngSyntaxError(
              `"${p}" is not a valid parameter name. Use simple words like "name" or "total_price".`,
              {
                lineNumber: ln.lineNum,
                sourceLine: ln.raw,
                suggestions: ['to greet with name:', 'to add with first and second:'],
              }
            );
          }
          params.push(p);
        }
      }
      this._knownActions.add(actionName);
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [{ type: 'ActionDefStmt', line: ln.lineNum, raw: ln.raw, name: actionName, params, body }, nextIdx];
    }

    // 6. WEB ROUTE
    m = headerBody.match(new RegExp(`^when\\s+someone\\s+visits\\s+${STR_TOKEN}$`));
    if (m) {
      const route = strings[parseInt(m[1], 10)];
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [{ type: 'WebRouteStmt', line: ln.lineNum, raw: ln.raw, route, body }, nextIdx];
    }

    // 7. DISCORD EXACT
    m = headerBody.match(new RegExp(`^when\\s+someone\\s+says\\s+${STR_TOKEN}\\s+in\\s+chat$`));
    if (m) {
      const trigger = strings[parseInt(m[1], 10)];
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [
        { type: 'DiscordOnMessageStmt', line: ln.lineNum, raw: ln.raw, trigger, matchType: 'exact', body },
        nextIdx,
      ];
    }

    // 8. DISCORD PREFIX
    m = headerBody.match(
      new RegExp(`^when\\s+someone\\s+sends\\s+a\\s+message\\s+starting\\s+with\\s+${STR_TOKEN}\\s+in\\s+chat$`)
    );
    if (m) {
      const trigger = strings[parseInt(m[1], 10)];
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [
        { type: 'DiscordOnMessageStmt', line: ln.lineNum, raw: ln.raw, trigger, matchType: 'prefix', body },
        nextIdx,
      ];
    }

    // 9. GAME KEY PRESS: when the user presses "<key>": / when someone presses "<key>":
    m = headerBody.match(new RegExp(`^when\\s+(?:the\\s+user|someone|player)\\s+presses\\s+${STR_TOKEN}$`));
    if (m) {
      const key = strings[parseInt(m[1], 10)].toLowerCase().trim();
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [{ type: 'KeyPressEventStmt', line: ln.lineNum, raw: ln.raw, key, body }, nextIdx];
    }

    // 10. GAME CANVAS CLICK: when the user clicks [the canvas]:
    if (/^when\s+(?:the\s+user|someone|player)\s+clicks(?:\s+(?:the\s+)?canvas)?$/.test(headerBody)) {
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [{ type: 'CanvasClickEventStmt', line: ln.lineNum, raw: ln.raw, body }, nextIdx];
    }

    // 11. GAME INTERVAL LOOP: every <N> milliseconds: / every <N> seconds:
    m = headerBody.match(/^every\s+(.+?)\s+(milliseconds?|ms|seconds?)$/);
    if (m) {
      const intervalExpr = this._parseExpr(m[1], strings, ln.lineNum, ln.raw);
      const unit = m[2].startsWith('s') ? 's' : 'ms';
      const [body, nextIdx] = this._parseChildBlock(lines, idx, indent);
      return [{ type: 'IntervalLoopStmt', line: ln.lineNum, raw: ln.raw, interval: intervalExpr, unit, body }, nextIdx];
    }

    throw new EngSyntaxError("I didn't understand this block header.", {
      lineNumber: ln.lineNum,
      sourceLine: ln.raw,
      suggestions: suggestPhrasings(ln.content),
    });
  }

  _parseSimpleStatement(low, strings, lineNum, raw) {
    const text = stripTrailingPeriod(low);
    let m;

    // Stop loop / break
    if (text === 'stop loop' || text === 'stop the loop' || text === 'break') {
      return { type: 'BreakStmt', line: lineNum, raw };
    }

    // Return / give back
    m = text.match(/^(?:give\s+back|return)(?:\s+(.+))?$/);
    if (m) {
      const valExpr = m[1] ? this._parseExpr(m[1], strings, lineNum, raw) : null;
      return { type: 'ReturnStmt', line: lineNum, raw, value: valExpr };
    }

    // Multi-file import: use [actions from] "<file>" / import "<file>"
    m = text.match(/^(?:use(?:\s+actions\s+from)?|import)\s+(.+)$/);
    if (m) {
      return { type: 'ImportStmt', line: lineNum, raw, path: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    // Output
    m = text.match(/^(?:say|print|show|display)\s+(.+)$/);
    if (m) {
      return { type: 'SayStmt', line: lineNum, raw, value: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    // Speech: speak <expr>
    m = text.match(/^speak\s+(.+)$/);
    if (m) {
      return { type: 'SpeakStmt', line: lineNum, raw, value: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    // Sound: play a "<name>" sound / play sound "<name>"
    m = text.match(/^play\s+(?:(?:a|an|the)\s+)?(.+?)\s+sound$/);
    if (m) {
      return { type: 'PlaySoundStmt', line: lineNum, raw, sound: this._parseExpr(m[1], strings, lineNum, raw) };
    }
    m = text.match(/^play\s+sound\s+(.+)$/);
    if (m) {
      return { type: 'PlaySoundStmt', line: lineNum, raw, sound: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    // Canvas drawing commands
    if (text === 'clear the screen' || text === 'clear screen' || text === 'clear canvas') {
      return { type: 'CanvasCmdStmt', line: lineNum, raw, cmd: 'clear', args: {} };
    }
    m = text.match(/^set\s+(?:the\s+)?background\s+to\s+(.+)$/);
    if (m) {
      return {
        type: 'CanvasCmdStmt',
        line: lineNum,
        raw,
        cmd: 'background',
        args: { color: this._parseExpr(m[1], strings, lineNum, raw) },
      };
    }
    // draw a "<color>" circle at <x>, <y> with size <r>
    m = text.match(/^draw\s+(?:a|an)\s+(.+?)\s+circle\s+at\s+(.+?),\s*(.+?)\s+with\s+(?:size|radius)\s+(.+)$/);
    if (m) {
      return {
        type: 'CanvasCmdStmt',
        line: lineNum,
        raw,
        cmd: 'circle',
        args: {
          color: this._parseExpr(m[1], strings, lineNum, raw),
          x: this._parseExpr(m[2], strings, lineNum, raw),
          y: this._parseExpr(m[3], strings, lineNum, raw),
          size: this._parseExpr(m[4], strings, lineNum, raw),
        },
      };
    }
    // draw a "<color>" rectangle at <x>, <y> with width <w> and height <h>
    m = text.match(/^draw\s+(?:a|an)\s+(.+?)\s+(?:rectangle|rect|box)\s+at\s+(.+?),\s*(.+?)\s+with\s+width\s+(.+?)\s+and\s+height\s+(.+)$/);
    if (m) {
      return {
        type: 'CanvasCmdStmt',
        line: lineNum,
        raw,
        cmd: 'rect',
        args: {
          color: this._parseExpr(m[1], strings, lineNum, raw),
          x: this._parseExpr(m[2], strings, lineNum, raw),
          y: this._parseExpr(m[3], strings, lineNum, raw),
          width: this._parseExpr(m[4], strings, lineNum, raw),
          height: this._parseExpr(m[5], strings, lineNum, raw),
        },
      };
    }
    // draw a "<color>" line from <x1>, <y1> to <x2>, <y2>
    m = text.match(/^draw\s+(?:a|an)\s+(.+?)\s+line\s+from\s+(.+?),\s*(.+?)\s+to\s+(.+?),\s*(.+)$/);
    if (m) {
      return {
        type: 'CanvasCmdStmt',
        line: lineNum,
        raw,
        cmd: 'line',
        args: {
          color: this._parseExpr(m[1], strings, lineNum, raw),
          x1: this._parseExpr(m[2], strings, lineNum, raw),
          y1: this._parseExpr(m[3], strings, lineNum, raw),
          x2: this._parseExpr(m[4], strings, lineNum, raw),
          y2: this._parseExpr(m[5], strings, lineNum, raw),
        },
      };
    }
    // draw text "<msg>" at <x>, <y> [in "<color>"]
    m = text.match(/^draw\s+text\s+(.+?)\s+at\s+(.+?),\s*(.+?)(?:\s+in\s+(.+))?$/);
    if (m) {
      return {
        type: 'CanvasCmdStmt',
        line: lineNum,
        raw,
        cmd: 'text',
        args: {
          text: this._parseExpr(m[1], strings, lineNum, raw),
          x: this._parseExpr(m[2], strings, lineNum, raw),
          y: this._parseExpr(m[3], strings, lineNum, raw),
          color: m[4] ? this._parseExpr(m[4], strings, lineNum, raw) : { type: 'LiteralExpr', value: '#ffffff' },
        },
      };
    }

    // Persistent storage: save <var> to storage / load <var> from storage
    m = text.match(new RegExp(`^save\\s+(${IDENT})\\s+(?:to|in)\\s+storage$`));
    if (m) {
      return { type: 'StorageSaveStmt', line: lineNum, raw, key: m[1], value: { type: 'VariableExpr', line: lineNum, raw, name: m[1] } };
    }
    m = text.match(new RegExp(`^load\\s+(${IDENT})\\s+from\\s+storage$`));
    if (m) {
      return { type: 'StorageLoadStmt', line: lineNum, raw, key: m[1], target: m[1] };
    }

    // List helpers: sort <list> / reverse <list>
    m = text.match(new RegExp(`^sort\\s+(${IDENT})$`));
    if (m) {
      return { type: 'ListTransformStmt', line: lineNum, raw, op: 'sort', target: m[1] };
    }
    m = text.match(new RegExp(`^reverse\\s+(${IDENT})$`));
    if (m) {
      return { type: 'ListTransformStmt', line: lineNum, raw, op: 'reverse', target: m[1] };
    }

    // Input
    m = text.match(new RegExp(`^ask\\s+(.+?)\\s+(?:and\\s+remember(?:\\s+it)?\\s+as|as)\\s+(${IDENT})$`));
    if (m) {
      return {
        type: 'AskStmt',
        line: lineNum,
        raw,
        prompt: this._parseExpr(m[1], strings, lineNum, raw),
        target: m[2],
      };
    }

    // Wait / pause
    m = text.match(/^(?:wait|pause\s+for)\s+(.+?)\s+seconds?$/);
    if (m) {
      return { type: 'WaitStmt', line: lineNum, raw, seconds: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    // Random number assignment
    m = text.match(
      new RegExp(`^pick\\s+a\\s+random\\s+number\\s+(?:from|between)\\s+(.+?)\\s+(?:to|and)\\s+(.+?)\\s+as\\s+(${IDENT})$`)
    );
    if (m) {
      return {
        type: 'AssignStmt',
        line: lineNum,
        raw,
        name: m[3],
        value: {
          type: 'RandomNumberExpr',
          line: lineNum,
          raw,
          low: this._parseExpr(m[1], strings, lineNum, raw),
          high: this._parseExpr(m[2], strings, lineNum, raw),
        },
      };
    }

    // Random item assignment
    m = text.match(new RegExp(`^pick\\s+a\\s+random\\s+item\\s+from\\s+(.+?)\\s+as\\s+(${IDENT})$`));
    if (m) {
      return {
        type: 'AssignStmt',
        line: lineNum,
        raw,
        name: m[2],
        value: {
          type: 'RandomItemExpr',
          line: lineNum,
          raw,
          collection: this._parseExpr(m[1], strings, lineNum, raw),
        },
      };
    }

    // Record property assignment: set player's health to 85 / set player.health to 85
    m = text.match(new RegExp(`^set\\s+(${IDENT})(?:'s\\s+|\\.)(${IDENT})\\s+to\\s+(.+)$`));
    if (m) {
      return {
        type: 'SetPropertyStmt',
        line: lineNum,
        raw,
        target: m[1],
        attr: m[2],
        value: this._parseExpr(m[3], strings, lineNum, raw),
      };
    }

    // Variables & Memory
    m = text.match(new RegExp(`^remember\\s+(?:that\\s+)?(${IDENT})\\s+is\\s+(.+)$`));
    if (m) {
      return { type: 'AssignStmt', line: lineNum, raw, name: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^set\\s+(${IDENT})\\s+to\\s+(.+)$`));
    if (m) {
      return { type: 'AssignStmt', line: lineNum, raw, name: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^let\\s+(${IDENT})\\s+be\\s+(.+)$`));
    if (m) {
      return { type: 'AssignStmt', line: lineNum, raw, name: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^create\\s+(${IDENT})\\s+as\\s+(.+)$`));
    if (m) {
      return { type: 'AssignStmt', line: lineNum, raw, name: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    // Math & List Updates
    m = text.match(new RegExp(`^add\\s+(.+?)\\s+to\\s+(${IDENT})$`));
    if (m) {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'add', target: m[2], value: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^increase\\s+(${IDENT})\\s+by\\s+(.+)$`));
    if (m) {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'add', target: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^give\\s+(${IDENT})\\s+(.+)$`));
    if (m && m[1] !== 'back') {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'add', target: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^(?:subtract|take)\\s+(.+?)\\s+from\\s+(${IDENT})$`));
    if (m) {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'subtract', target: m[2], value: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^decrease\\s+(${IDENT})\\s+by\\s+(.+)$`));
    if (m) {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'subtract', target: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^multiply\\s+(${IDENT})\\s+by\\s+(.+)$`));
    if (m) {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'multiply', target: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^divide\\s+(${IDENT})\\s+by\\s+(.+)$`));
    if (m) {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'divide', target: m[1], value: this._parseExpr(m[2], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^put\\s+(.+?)\\s+(?:in|into)\\s+(${IDENT})$`));
    if (m) {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'put', target: m[2], value: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    m = text.match(new RegExp(`^remove\\s+(.+?)\\s+from\\s+(${IDENT})$`));
    if (m) {
      return { type: 'UpdateVarStmt', line: lineNum, raw, op: 'remove', target: m[2], value: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    // Power Modules
    m = text.match(new RegExp(`^get\\s+data\\s+from\\s+(.+?)\\s+as\\s+(${IDENT})$`));
    if (m) {
      return { type: 'HttpGetStmt', line: lineNum, raw, url: this._parseExpr(m[1], strings, lineNum, raw), target: m[2] };
    }

    m = text.match(/^start\s+(?:a\s+)?web\s+server\s+on\s+port\s+(.+)$/);
    if (m) {
      return { type: 'StartWebServerStmt', line: lineNum, raw, port: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    m = text.match(/^send\s+back\s+(.+)$/);
    if (m) {
      return { type: 'SendBackStmt', line: lineNum, raw, value: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    m = text.match(/^connect\s+to\s+discord\s+with\s+token\s+from\s+environment\s+(.+)$/);
    if (m) {
      return { type: 'DiscordConnectStmt', line: lineNum, raw, token: this._parseExpr(m[1], strings, lineNum, raw), fromEnv: true };
    }

    m = text.match(/^connect\s+to\s+discord\s+with\s+token\s+(.+)$/);
    if (m) {
      return { type: 'DiscordConnectStmt', line: lineNum, raw, token: this._parseExpr(m[1], strings, lineNum, raw), fromEnv: false };
    }

    m = text.match(/^reply\s+with\s+(.+)$/);
    if (m) {
      return { type: 'ReplyWithStmt', line: lineNum, raw, value: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    // Action calls
    m = text.match(new RegExp(`^do\\s+(${IDENT})(?:\\s+with\\s+(.+))?$`));
    if (m) {
      const args = m[2] ? this._parseArgList(m[2], strings, lineNum, raw) : [];
      return { type: 'ActionCallStmt', line: lineNum, raw, name: m[1], args };
    }

    m = text.match(new RegExp(`^(${IDENT})(?:\\s+with\\s+(.+))?$`));
    if (m && this._knownActions.has(m[1])) {
      const args = m[2] ? this._parseArgList(m[2], strings, lineNum, raw) : [];
      return { type: 'ActionCallStmt', line: lineNum, raw, name: m[1], args };
    }

    throw new EngSyntaxError("I didn't recognize this instruction.", {
      lineNumber: lineNum,
      sourceLine: raw,
      suggestions: suggestPhrasings(raw),
    });
  }

  _parseArgList(argsText, strings, lineNum, raw) {
    const parts = splitTopLevel(argsText, '(?:,\\s*and\\s+|,\\s*|\\s+and\\s+)');
    return parts.filter(Boolean).map((p) => this._parseExpr(p, strings, lineNum, raw));
  }

  _parseCondition(text, strings, lineNum, raw) {
    text = text.trim();
    if (!text) {
      throw new EngSyntaxError("Missing condition after 'if' or 'while'.", {
        lineNumber: lineNum,
        sourceLine: raw,
        suggestions: ['if score is greater than 10:'],
      });
    }

    if (this._isWrappedInParens(text)) {
      return this._parseCondition(text.slice(1, -1), strings, lineNum, raw);
    }

    const orParts = splitTopLevel(text, '\\s+or\\s+');
    if (orParts.length > 1) {
      let node = this._parseCondition(orParts[0], strings, lineNum, raw);
      for (let i = 1; i < orParts.length; i++) {
        node = {
          type: 'LogicalExpr',
          line: lineNum,
          raw,
          op: 'or',
          left: node,
          right: this._parseCondition(orParts[i], strings, lineNum, raw),
        };
      }
      return node;
    }

    const andParts = splitTopLevel(text, '\\s+and\\s+');
    if (andParts.length > 1) {
      let node = this._parseCondition(andParts[0], strings, lineNum, raw);
      for (let i = 1; i < andParts.length; i++) {
        node = {
          type: 'LogicalExpr',
          line: lineNum,
          raw,
          op: 'and',
          left: node,
          right: this._parseCondition(andParts[i], strings, lineNum, raw),
        };
      }
      return node;
    }

    if (/^not\s+/.test(text)) {
      return {
        type: 'UnaryOpExpr',
        line: lineNum,
        raw,
        op: 'not',
        operand: this._parseCondition(text.slice(4), strings, lineNum, raw),
      };
    }

    for (const [phrase, op] of COMPARISON_OPS) {
      const parts = splitTopLevel(text, `\\s+${escapeRegex(phrase)}\\s+`);
      if (parts.length === 2 && parts[0] && parts[1]) {
        return {
          type: 'ComparisonExpr',
          line: lineNum,
          raw,
          op,
          left: this._parseExpr(parts[0], strings, lineNum, raw),
          right: this._parseExpr(parts[1], strings, lineNum, raw),
        };
      }
    }

    return this._parseExpr(text, strings, lineNum, raw);
  }

  _parseExpr(text, strings, lineNum, raw) {
    text = text.trim();
    if (!text) {
      throw new EngSyntaxError(
        'Expected a value here (like a number, text in quotes, or variable name).',
        { lineNumber: lineNum, sourceLine: raw }
      );
    }

    if (this._isWrappedInParens(text)) {
      return this._parseExpr(text.slice(1, -1), strings, lineNum, raw);
    }

    // Empty record / empty list
    if (text === 'an empty record' || text === 'empty record' || text === 'a record') {
      return { type: 'RecordLiteralExpr', line: lineNum, raw, entries: [] };
    }
    if (text === 'an empty list' || text === 'empty list' || text === 'a list') {
      return { type: 'ListLiteralExpr', line: lineNum, raw, items: [] };
    }

    let m;

    // Record literal: a record with name "Alex", health 100, coins 0
    m = text.match(/^a\s+record\s+with\s+(.+)$/);
    if (m) {
      const rawPairs = splitTopLevel(m[1], ',\\s*(?:and\\s+)?');
      const entries = [];
      for (const pair of rawPairs) {
        if (!pair) continue;
        const pm = pair.match(new RegExp(`^(${IDENT})(?:\\s+is|\\s*:)\\s+(.+)$`)) ||
          pair.match(new RegExp(`^(${IDENT})\\s+(.+)$`));
        if (!pm) {
          throw new EngSyntaxError(
            `Could not understand record field "${pair}". Try: a record with name "Alex", health 100`,
            { lineNumber: lineNum, sourceLine: raw }
          );
        }
        entries.push({ key: pm[1], value: this._parseExpr(pm[2], strings, lineNum, raw) });
      }
      return { type: 'RecordLiteralExpr', line: lineNum, raw, entries };
    }

    // List literal
    m = text.match(/^a\s+list\s+of\s+(.+)$/);
    if (m) {
      const rawItems = splitTopLevel(m[1], ',\\s*(?:and\\s+)?');
      const items = rawItems.filter(Boolean).map((item) => this._parseExpr(item, strings, lineNum, raw));
      return { type: 'ListLiteralExpr', line: lineNum, raw, items };
    }

    // Built-in Text & List Helper Expressions
    m = text.match(/^(?:the\s+)?(?:length\s+of|how\s+many\s+items\s+(?:are\s+)?in)\s+(.+)$/);
    if (m) {
      return { type: 'HelperExpr', line: lineNum, raw, fn: 'length', target: this._parseExpr(m[1], strings, lineNum, raw) };
    }
    m = text.match(/^(?:the\s+)?first\s+item\s+(?:of|in)\s+(.+)$/);
    if (m) {
      return { type: 'HelperExpr', line: lineNum, raw, fn: 'first', target: this._parseExpr(m[1], strings, lineNum, raw) };
    }
    m = text.match(/^(?:the\s+)?last\s+item\s+(?:of|in)\s+(.+)$/);
    if (m) {
      return { type: 'HelperExpr', line: lineNum, raw, fn: 'last', target: this._parseExpr(m[1], strings, lineNum, raw) };
    }
    m = text.match(/^(?:the\s+)?uppercase\s+of\s+(.+)$/);
    if (m) {
      return { type: 'HelperExpr', line: lineNum, raw, fn: 'upper', target: this._parseExpr(m[1], strings, lineNum, raw) };
    }
    m = text.match(/^(?:the\s+)?lowercase\s+of\s+(.+)$/);
    if (m) {
      return { type: 'HelperExpr', line: lineNum, raw, fn: 'lower', target: this._parseExpr(m[1], strings, lineNum, raw) };
    }

    // Random number
    m = text.match(/^(?:a\s+)?random\s+number\s+(?:between|from)\s+(.+?)\s+(?:and|to)\s+(.+)$/);
    if (m) {
      return {
        type: 'RandomNumberExpr',
        line: lineNum,
        raw,
        low: this._parseExpr(m[1], strings, lineNum, raw),
        high: this._parseExpr(m[2], strings, lineNum, raw),
      };
    }

    // Random item
    m = text.match(/^(?:a\s+)?random\s+item\s+from\s+(.+)$/);
    if (m) {
      return {
        type: 'RandomItemExpr',
        line: lineNum,
        raw,
        collection: this._parseExpr(m[1], strings, lineNum, raw),
      };
    }

    // Explicit action call expression
    m = text.match(new RegExp(`^do\\s+(${IDENT})(?:\\s+with\\s+(.+))?$`));
    if (m) {
      const args = m[2] ? this._parseArgList(m[2], strings, lineNum, raw) : [];
      return { type: 'ActionCallExpr', line: lineNum, raw, name: m[1], args };
    }

    // Action call without "do"
    m = text.match(new RegExp(`^(${IDENT})\\s+with\\s+(.+)$`));
    if (m) {
      const args = this._parseArgList(m[2], strings, lineNum, raw);
      return { type: 'ActionCallExpr', line: lineNum, raw, name: m[1], args };
    }

    // Binary + and -
    const addMatch = findTopLevelOp(text, new Set(['+', '-']), true);
    if (addMatch) {
      const [pos, op] = addMatch;
      return {
        type: 'BinaryOpExpr',
        line: lineNum,
        raw,
        op,
        left: this._parseExpr(text.slice(0, pos), strings, lineNum, raw),
        right: this._parseExpr(text.slice(pos + 1), strings, lineNum, raw),
      };
    }

    // Binary *, /, %
    const mulMatch = findTopLevelOp(text, new Set(['*', '/', '%']), true);
    if (mulMatch) {
      const [pos, op] = mulMatch;
      return {
        type: 'BinaryOpExpr',
        line: lineNum,
        raw,
        op,
        left: this._parseExpr(text.slice(0, pos), strings, lineNum, raw),
        right: this._parseExpr(text.slice(pos + 1), strings, lineNum, raw),
      };
    }

    // Unary minus
    if (text.startsWith('-')) {
      const operand = this._parseExpr(text.slice(1), strings, lineNum, raw);
      if (operand.type === 'LiteralExpr' && typeof operand.value === 'number') {
        return { type: 'LiteralExpr', line: lineNum, raw, value: -operand.value };
      }
      return { type: 'UnaryOpExpr', line: lineNum, raw, op: '-', operand };
    }

    // String token
    m = text.match(STR_TOKEN_FULL);
    if (m) {
      return { type: 'StringExpr', line: lineNum, raw, template: strings[parseInt(m[1], 10)] };
    }

    // Booleans
    if (text === 'true' || text === 'yes') {
      return { type: 'LiteralExpr', line: lineNum, raw, value: true };
    }
    if (text === 'false' || text === 'no') {
      return { type: 'LiteralExpr', line: lineNum, raw, value: false };
    }

    // Numbers
    if (/^\d+$/.test(text)) {
      return { type: 'LiteralExpr', line: lineNum, raw, value: parseInt(text, 10) };
    }
    if (/^\d+\.\d+$/.test(text)) {
      return { type: 'LiteralExpr', line: lineNum, raw, value: parseFloat(text) };
    }

    // Possessive property access: weather's temp
    if (text.includes("'s ")) {
      const parts = text.split("'s ").map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2 && parts.every((p) => IDENT_FULL.test(p))) {
        let node = { type: 'VariableExpr', line: lineNum, raw, name: parts[0] };
        for (let i = 1; i < parts.length; i++) {
          node = { type: 'PropertyAccessExpr', line: lineNum, raw, target: node, attr: parts[i] };
        }
        return node;
      }
    }

    // Dotted property access: weather.temp
    if (text.includes('.')) {
      const parts = text.split('.');
      if (parts.length >= 2 && parts.every((p) => IDENT_FULL.test(p))) {
        let node = { type: 'VariableExpr', line: lineNum, raw, name: parts[0] };
        for (let i = 1; i < parts.length; i++) {
          node = { type: 'PropertyAccessExpr', line: lineNum, raw, target: node, attr: parts[i] };
        }
        return node;
      }
    }

    // Known 0-arg action call
    if (IDENT_FULL.test(text) && this._knownActions.has(text)) {
      return { type: 'ActionCallExpr', line: lineNum, raw, name: text, args: [] };
    }

    // Variable reference
    if (IDENT_FULL.test(text)) {
      return { type: 'VariableExpr', line: lineNum, raw, name: text };
    }

    throw new EngSyntaxError(
      `I could not understand the value "${text}". If this is text, wrap it in "double quotes".`,
      { lineNumber: lineNum, sourceLine: raw }
    );
  }

  _isWrappedInParens(text) {
    if (!text.startsWith('(') || !text.endsWith(')')) return false;
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '(') depth += 1;
      else if (text[i] === ')') {
        depth -= 1;
        if (depth === 0 && i < text.length - 1) return false;
      }
    }
    return depth === 0;
  }
}

export function parseSource(source, extraActions = new Set()) {
  const parser = new EngParser();
  return parser.parse(source, extraActions);
}

export function checkSyntax(source) {
  try {
    parseSource(source);
    return [];
  } catch (err) {
    if (err instanceof EngSyntaxError) {
      const fix = getSmartFix(err.sourceLine || '');
      return [
        {
          line: err.lineNumber || 1,
          message: err.engMessage,
          sourceLine: err.sourceLine || '',
          suggestions: err.suggestions || [],
          quickFix: fix,
          severity: 'error',
        },
      ];
    }
    return [{ line: 1, message: String(err), sourceLine: '', suggestions: [], quickFix: null, severity: 'error' }];
  }
}

// ---------------------------------------------------------------------------
// Runtime Environment & Formatting
// ---------------------------------------------------------------------------

class BreakSignal {}
class ReturnSignal {
  constructor(value = null) {
    this.value = value;
  }
}
class SendBackSignal {
  constructor(value = null) {
    this.value = value;
  }
}
class ReplySignal {
  constructor(value = null) {
    this.value = value;
  }
}

export class Environment {
  constructor(parent = null) {
    this.values = new Map();
    this.parent = parent;
  }

  get(name, line = 0, raw = '') {
    const key = name.toLowerCase();
    if (this.values.has(key)) return this.values.get(key);
    if (this.parent) return this.parent.get(key, line, raw);
    throw new EngRuntimeError(
      `I don't know what "${name}" is yet. Try defining it first, like: remember ${name} is 0`,
      { lineNumber: line || null, sourceLine: raw || null }
    );
  }

  has(name) {
    const key = name.toLowerCase();
    if (this.values.has(key)) return true;
    return this.parent ? this.parent.has(key) : false;
  }

  defineLocal(name, value) {
    this.values.set(name.toLowerCase(), value);
  }

  set(name, value) {
    const key = name.toLowerCase();
    if (this.values.has(key)) {
      this.values.set(key, value);
      return;
    }
    if (this.parent && this.parent.has(key)) {
      this.parent.set(key, value);
      return;
    }
    this.values.set(key, value);
  }

  toEntries() {
    const entries = [];
    for (const [k, v] of this.values.entries()) {
      entries.push({ name: k, value: v, type: getEngTypeName(v), formatted: formatValue(v) });
    }
    return entries;
  }
}

export function getEngTypeName(value) {
  if (value === null || value === undefined) return 'Empty';
  if (typeof value === 'boolean') return 'Yes/No';
  if (typeof value === 'number') return 'Number';
  if (typeof value === 'string') return 'Text';
  if (Array.isArray(value)) return `List (${value.length})`;
  if (typeof value === 'object') return `Record (${Object.keys(value).length})`;
  return typeof value;
}

export function formatValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) return value.map(formatValue).join(', ');
  if (typeof value === 'number' && Number.isInteger(value)) return String(value);
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function convertUserInput(text) {
  const stripped = String(text).trim();
  if (/^-?\d+$/.test(stripped)) return parseInt(stripped, 10);
  if (/^-?\d+\.\d+$/.test(stripped)) return parseFloat(stripped);
  return text;
}

function isRealNumber(v) {
  return typeof v === 'number' && !Number.isNaN(v);
}

function compileRoutePattern(route) {
  const paramNames = [];
  const escaped = route.replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (_, name) => {
    paramNames.push(name);
    return '([^/]+)';
  });
  return { regex: new RegExp(`^${escaped}$`), paramNames };
}

// ---------------------------------------------------------------------------
// Async Interpreter
// ---------------------------------------------------------------------------

export class EngInterpreter {
  constructor({
    outputFn = (msg) => console.log(msg),
    inputFn = async () => '',
    sleepFn = async (secs) => new Promise((r) => setTimeout(r, secs * 1000)),
    fetchFn = null,
    canvasFn = null,
    speakFn = null,
    soundFn = null,
    storageGetFn = null,
    storageSetFn = null,
    resolveImportFn = null,
    onBeforeStatement = null,
    onStateChange = null,
    maxSteps = 100000,
  } = {}) {
    this.outputFn = outputFn;
    this.inputFn = inputFn;
    this.sleepFn = sleepFn;
    this.fetchFn = fetchFn || this._defaultFetch.bind(this);
    this.canvasFn = canvasFn;
    this.speakFn = speakFn;
    this.soundFn = soundFn;
    this.storageGetFn = storageGetFn;
    this.storageSetFn = storageSetFn;
    this.resolveImportFn = resolveImportFn;
    this.onBeforeStatement = onBeforeStatement;
    this.onStateChange = onStateChange;
    this.maxSteps = maxSteps;

    this.globalEnv = new Environment();
    this.actions = new Map();
    this.webServer = null;
    this.discordBot = null;
    this.canvasCommands = [];
    this.keyHandlers = [];
    this.clickHandlers = [];
    this.intervalHandlers = [];
    this._activeTimers = [];
    this._memoryStorage = new Map();
    this._importedFiles = new Set();
    this._stopped = false;
    this._steps = 0;
  }

  stop() {
    this._stopped = true;
    for (const id of this._activeTimers) {
      clearInterval(id);
    }
    this._activeTimers = [];
  }

  hasInteractiveGame() {
    return (
      this.keyHandlers.length > 0 ||
      this.clickHandlers.length > 0 ||
      this.intervalHandlers.length > 0
    );
  }

  _tick() {
    if (this._stopped) throw new EngStopSignal();
    this._steps += 1;
    if (this._steps > this.maxSteps) {
      throw new EngRuntimeError(
        `Stopped after ${this.maxSteps.toLocaleString()} steps to prevent an infinite loop. Check your loop condition!`
      );
    }
  }

  async _defaultFetch(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new EngRuntimeError(`Could not fetch "${url}" (HTTP ${res.status}).`);
      }
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    } catch (err) {
      if (err instanceof EngRuntimeError) throw err;
      throw new EngRuntimeError(
        `Could not fetch data from "${url}". (${err.message || 'Network or CORS blocked in browser'})`
      );
    }
  }

  async execute(program) {
    this._steps = 0;
    this._stopped = false;
    for (const stmt of program.statements) {
      await this._execStmt(stmt, this.globalEnv);
    }
    if (this.onStateChange) this.onStateChange(this);
  }

  async executeStatement(stmt) {
    this._stopped = false;
    await this._execStmt(stmt, this.globalEnv);
    if (this.onStateChange) this.onStateChange(this);
  }

  async _execBlock(stmts, env) {
    for (const stmt of stmts) {
      await this._execStmt(stmt, env);
    }
  }

  async _execStmt(stmt, env) {
    this._tick();

    if (this.onBeforeStatement) {
      await this.onBeforeStatement(stmt, this);
      if (this._stopped) throw new EngStopSignal();
    }

    switch (stmt.type) {
      case 'AssignStmt': {
        const val = await this._evalExpr(stmt.value, env);
        env.set(stmt.name, val);
        return;
      }

      case 'SetPropertyStmt': {
        const obj = env.get(stmt.target, stmt.line, stmt.raw);
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
          throw new EngRuntimeError(
            `"${stmt.target}" is not a record, so I cannot set "${stmt.attr}" on it.`,
            { lineNumber: stmt.line, sourceLine: stmt.raw }
          );
        }
        obj[stmt.attr] = await this._evalExpr(stmt.value, env);
        return;
      }

      case 'UpdateVarStmt': {
        await this._execUpdate(stmt, env);
        return;
      }

      case 'ListTransformStmt': {
        const coll = env.get(stmt.target, stmt.line, stmt.raw);
        if (!Array.isArray(coll)) {
          throw new EngRuntimeError(
            `"${stmt.target}" must be a list to ${stmt.op} it.`,
            { lineNumber: stmt.line, sourceLine: stmt.raw }
          );
        }
        if (stmt.op === 'sort') {
          coll.sort((a, b) => {
            if (typeof a === 'number' && typeof b === 'number') return a - b;
            return formatValue(a).localeCompare(formatValue(b));
          });
        } else if (stmt.op === 'reverse') {
          coll.reverse();
        }
        return;
      }

      case 'SayStmt': {
        const val = await this._evalExpr(stmt.value, env);
        this.outputFn(formatValue(val));
        return;
      }

      case 'SpeakStmt': {
        const text = formatValue(await this._evalExpr(stmt.value, env));
        if (this.speakFn) {
          await this.speakFn(text);
        } else {
          this.outputFn(`[Speak] ${text}`);
        }
        return;
      }

      case 'PlaySoundStmt': {
        const soundName = formatValue(await this._evalExpr(stmt.sound, env)).toLowerCase();
        if (this.soundFn) {
          await this.soundFn(soundName);
        } else {
          this.outputFn(`[Sound] ${soundName}`);
        }
        return;
      }

      case 'CanvasCmdStmt': {
        const evaluated = {};
        for (const [k, expr] of Object.entries(stmt.args)) {
          evaluated[k] = await this._evalExpr(expr, env);
        }
        const drawOp = { cmd: stmt.cmd, args: evaluated };
        this.canvasCommands.push(drawOp);
        if (this.canvasFn) {
          this.canvasFn(drawOp);
        }
        return;
      }

      case 'StorageSaveStmt': {
        const val = await this._evalExpr(stmt.value, env);
        if (this.storageSetFn) {
          this.storageSetFn(stmt.key, val);
        } else {
          this._memoryStorage.set(stmt.key, val);
        }
        return;
      }

      case 'StorageLoadStmt': {
        let val;
        if (this.storageGetFn) {
          val = this.storageGetFn(stmt.key);
        } else {
          val = this._memoryStorage.get(stmt.key);
        }
        if (val === undefined) {
          throw new EngRuntimeError(
            `Nothing saved under "${stmt.key}" in storage yet. Save it first with: save ${stmt.key} to storage`,
            { lineNumber: stmt.line, sourceLine: stmt.raw }
          );
        }
        env.set(stmt.target, val);
        return;
      }

      case 'ImportStmt': {
        const path = formatValue(await this._evalExpr(stmt.path, env));
        if (this._importedFiles.has(path)) return;
        if (!this.resolveImportFn) {
          throw new EngRuntimeError(`Cannot import "${path}" because multi-file imports are not enabled here.`, {
            lineNumber: stmt.line,
            sourceLine: stmt.raw,
          });
        }
        const importedSrc = this.resolveImportFn(path);
        if (importedSrc == null) {
          throw new EngRuntimeError(`Could not find file "${path}" to import.`, {
            lineNumber: stmt.line,
            sourceLine: stmt.raw,
          });
        }
        this._importedFiles.add(path);
        const importedProg = parseSource(importedSrc, new Set(this.actions.keys()));
        await this._execBlock(importedProg.statements, this.globalEnv);
        return;
      }

      case 'AskStmt': {
        const promptVal = formatValue(await this._evalExpr(stmt.prompt, env));
        const promptStr = promptVal.endsWith(' ') ? promptVal : promptVal + ' ';
        const rawAnswer = await this.inputFn(promptStr);
        if (this._stopped) throw new EngStopSignal();
        env.set(stmt.target, convertUserInput(rawAnswer));
        return;
      }

      case 'WaitStmt': {
        const secs = await this._evalExpr(stmt.seconds, env);
        if (!isRealNumber(secs) || secs < 0) {
          throw new EngRuntimeError(
            `Wait time must be a positive number of seconds, not "${secs}".`,
            { lineNumber: stmt.line, sourceLine: stmt.raw }
          );
        }
        await this.sleepFn(secs);
        if (this._stopped) throw new EngStopSignal();
        return;
      }

      case 'IfStmt': {
        for (const branch of stmt.branches) {
          if (branch.condition === null || this._isTruthy(await this._evalExpr(branch.condition, env))) {
            await this._execBlock(branch.body, env);
            break;
          }
        }
        return;
      }

      case 'RepeatTimesStmt': {
        const count = await this._evalExpr(stmt.count, env);
        if (!isRealNumber(count)) {
          throw new EngRuntimeError(`Repeat count must be a number, not "${count}".`, {
            lineNumber: stmt.line,
            sourceLine: stmt.raw,
          });
        }
        const n = Math.floor(count);
        for (let i = 0; i < n; i++) {
          try {
            await this._execBlock(stmt.body, env);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        return;
      }

      case 'WhileStmt': {
        while (this._isTruthy(await this._evalExpr(stmt.condition, env))) {
          try {
            await this._execBlock(stmt.body, env);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        return;
      }

      case 'ForEachStmt': {
        const coll = await this._evalExpr(stmt.collection, env);
        if (!Array.isArray(coll)) {
          throw new EngRuntimeError(
            `You can only loop over a list with "for each", not "${formatValue(coll)}".`,
            { lineNumber: stmt.line, sourceLine: stmt.raw }
          );
        }
        for (const item of [...coll]) {
          env.set(stmt.itemVar, item);
          try {
            await this._execBlock(stmt.body, env);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        return;
      }

      case 'BreakStmt':
        throw new BreakSignal();

      case 'ActionDefStmt':
        this.actions.set(stmt.name.toLowerCase(), stmt);
        return;

      case 'ActionCallStmt':
        await this._callAction(stmt.name, stmt.args, env, stmt.line, stmt.raw);
        return;

      case 'ReturnStmt': {
        const val = stmt.value ? await this._evalExpr(stmt.value, env) : null;
        throw new ReturnSignal(val);
      }

      case 'HttpGetStmt': {
        const url = formatValue(await this._evalExpr(stmt.url, env));
        const data = await this.fetchFn(url);
        env.set(stmt.target, data);
        return;
      }

      case 'StartWebServerStmt': {
        const portVal = await this._evalExpr(stmt.port, env);
        if (!isRealNumber(portVal)) {
          throw new EngRuntimeError(`Port must be a number (like 8080), not "${portVal}".`, {
            lineNumber: stmt.line,
            sourceLine: stmt.raw,
          });
        }
        if (!this.webServer) {
          this.webServer = { port: Math.floor(portVal), routes: [] };
        } else {
          this.webServer.port = Math.floor(portVal);
        }
        return;
      }

      case 'WebRouteStmt': {
        if (!this.webServer) {
          this.webServer = { port: 8080, routes: [] };
        }
        const { regex, paramNames } = compileRoutePattern(stmt.route);
        const body = stmt.body;
        this.webServer.routes.push({
          route: stmt.route,
          regex,
          paramNames,
          handler: async (params) => {
            const reqEnv = new Environment(this.globalEnv);
            for (const [k, v] of Object.entries(params)) {
              reqEnv.defineLocal(k, v);
            }
            try {
              await this._execBlock(body, reqEnv);
            } catch (sig) {
              if (sig instanceof SendBackSignal) return sig.value;
              throw sig;
            }
            return '';
          },
        });
        return;
      }

      case 'SendBackStmt': {
        const val = await this._evalExpr(stmt.value, env);
        throw new SendBackSignal(val);
      }

      case 'DiscordConnectStmt': {
        if (!this.discordBot) {
          this.discordBot = { token: '', fromEnv: false, handlers: [] };
        }
        this.discordBot.token = formatValue(await this._evalExpr(stmt.token, env));
        this.discordBot.fromEnv = stmt.fromEnv;
        return;
      }

      case 'DiscordOnMessageStmt': {
        if (!this.discordBot) {
          this.discordBot = { token: '', fromEnv: false, handlers: [] };
        }
        const body = stmt.body;
        this.discordBot.handlers.push({
          trigger: stmt.trigger,
          matchType: stmt.matchType,
          handler: async (ctx) => {
            const msgEnv = new Environment(this.globalEnv);
            for (const [k, v] of Object.entries(ctx)) {
              msgEnv.defineLocal(k, v);
            }
            try {
              await this._execBlock(body, msgEnv);
            } catch (sig) {
              if (sig instanceof ReplySignal) return formatValue(sig.value);
              throw sig;
            }
            return null;
          },
        });
        return;
      }

      case 'ReplyWithStmt': {
        const val = await this._evalExpr(stmt.value, env);
        throw new ReplySignal(val);
      }

      case 'KeyPressEventStmt': {
        this.keyHandlers.push({ key: stmt.key, body: stmt.body });
        return;
      }

      case 'CanvasClickEventStmt': {
        this.clickHandlers.push({ body: stmt.body });
        return;
      }

      case 'IntervalLoopStmt': {
        const rawVal = await this._evalExpr(stmt.interval, env);
        if (!isRealNumber(rawVal) || rawVal <= 0) {
          throw new EngRuntimeError(`Interval must be a positive number, not "${rawVal}".`, {
            lineNumber: stmt.line,
            sourceLine: stmt.raw,
          });
        }
        const ms = Math.max(16, stmt.unit === 's' ? rawVal * 1000 : rawVal);
        this.intervalHandlers.push({ ms, body: stmt.body });
        return;
      }

      default:
        throw new EngRuntimeError(`Unsupported statement type: ${stmt.type}`, {
          lineNumber: stmt.line,
          sourceLine: stmt.raw,
        });
    }
  }

  async dispatchKey(rawKey) {
    if (this._stopped || this.keyHandlers.length === 0) return;
    const keyMap = {
      arrowleft: 'left',
      arrowright: 'right',
      arrowup: 'up',
      arrowdown: 'down',
      ' ': 'space',
    };
    const low = String(rawKey).toLowerCase();
    const norm = keyMap[low] || low;
    for (const h of this.keyHandlers) {
      if (h.key === norm || h.key === 'any') {
        this._steps = 0;
        this.globalEnv.set('last_key', norm);
        await this._execBlock(h.body, this.globalEnv);
        if (this.onStateChange) this.onStateChange(this);
      }
    }
  }

  async dispatchCanvasClick(x, y) {
    if (this._stopped || this.clickHandlers.length === 0) return;
    for (const h of this.clickHandlers) {
      this._steps = 0;
      this.globalEnv.set('mouse_x', Math.round(x));
      this.globalEnv.set('mouse_y', Math.round(y));
      await this._execBlock(h.body, this.globalEnv);
      if (this.onStateChange) this.onStateChange(this);
    }
  }

  startGameLoops(onError = null) {
    for (const h of this.intervalHandlers) {
      let busy = false;
      const id = setInterval(async () => {
        if (this._stopped || busy) return;
        busy = true;
        try {
          this._steps = 0;
          await this._execBlock(h.body, this.globalEnv);
          if (this.onStateChange) this.onStateChange(this);
        } catch (err) {
          if (!(err instanceof EngStopSignal)) {
            this.stop();
            if (onError) onError(err);
          }
        } finally {
          busy = false;
        }
      }, h.ms);
      this._activeTimers.push(id);
    }
  }

  async dispatchWebRequest(path) {
    if (!this.webServer) {
      return { status: 404, body: 'No web server is running.' };
    }
    const cleanPath = path.startsWith('/') ? path : '/' + path;
    for (const entry of this.webServer.routes) {
      const m = cleanPath.match(entry.regex);
      if (m) {
        const params = {};
        entry.paramNames.forEach((name, idx) => {
          params[name] = decodeURIComponent(m[idx + 1]);
        });
        const result = await entry.handler(params);
        return { status: 200, body: formatValue(result), raw: result };
      }
    }
    return { status: 404, body: `404 Not Found: No ENG route matched "${cleanPath}"` };
  }

  async dispatchDiscordMessage(content, author = 'You') {
    if (!this.discordBot) return [];
    const replies = [];
    const text = String(content).trim();
    const low = text.toLowerCase();
    for (const h of this.discordBot.handlers) {
      const trigLow = h.trigger.toLowerCase();
      const matched = h.matchType === 'exact' ? low === trigLow : low.startsWith(trigLow);
      if (matched) {
        const reply = await h.handler({ author, message: text, content: text });
        if (reply !== null) replies.push(reply);
      }
    }
    return replies;
  }

  async _execUpdate(stmt, env) {
    const current = env.get(stmt.target, stmt.line, stmt.raw);
    const val = await this._evalExpr(stmt.value, env);

    if (stmt.op === 'put') {
      if (!Array.isArray(current)) {
        throw new EngRuntimeError(
          `"${stmt.target}" is not a list, so I cannot put items into it.`,
          { lineNumber: stmt.line, sourceLine: stmt.raw }
        );
      }
      current.push(val);
      return;
    }

    if (stmt.op === 'remove') {
      if (!Array.isArray(current)) {
        throw new EngRuntimeError(
          `"${stmt.target}" is not a list, so I cannot remove items from it.`,
          { lineNumber: stmt.line, sourceLine: stmt.raw }
        );
      }
      const idx = current.indexOf(val);
      if (idx === -1) {
        throw new EngRuntimeError(
          `"${formatValue(val)}" is not in the list "${stmt.target}".`,
          { lineNumber: stmt.line, sourceLine: stmt.raw }
        );
      }
      current.splice(idx, 1);
      return;
    }

    if (stmt.op === 'add') {
      if (Array.isArray(current)) {
        current.push(val);
        return;
      }
      if (isRealNumber(current) && isRealNumber(val)) {
        env.set(stmt.target, current + val);
        return;
      }
      if (typeof current === 'string') {
        env.set(stmt.target, current + formatValue(val));
        return;
      }
      throw new EngRuntimeError(
        `Cannot add "${formatValue(val)}" to "${stmt.target}".`,
        { lineNumber: stmt.line, sourceLine: stmt.raw }
      );
    }

    if (!isRealNumber(current)) {
      throw new EngRuntimeError(
        `"${stmt.target}" must be a number to do math on it.`,
        { lineNumber: stmt.line, sourceLine: stmt.raw }
      );
    }
    if (!isRealNumber(val)) {
      throw new EngRuntimeError(
        `Expected a number for math, not "${formatValue(val)}".`,
        { lineNumber: stmt.line, sourceLine: stmt.raw }
      );
    }

    if (stmt.op === 'subtract') {
      env.set(stmt.target, current - val);
    } else if (stmt.op === 'multiply') {
      env.set(stmt.target, current * val);
    } else if (stmt.op === 'divide') {
      if (val === 0) {
        throw new EngRuntimeError('You cannot divide by zero!', {
          lineNumber: stmt.line,
          sourceLine: stmt.raw,
        });
      }
      env.set(stmt.target, current / val);
    }
  }

  async _callAction(name, argExprs, env, line, raw) {
    const action = this.actions.get(name.toLowerCase());
    if (!action) {
      throw new EngRuntimeError(
        `I don't know an action called "${name}". Define it first with: to ${name}:`,
        { lineNumber: line, sourceLine: raw }
      );
    }
    if (argExprs.length !== action.params.length) {
      throw new EngRuntimeError(
        `Action "${name}" expects ${action.params.length} value(s), but you gave ${argExprs.length}.`,
        { lineNumber: line, sourceLine: raw }
      );
    }

    const callEnv = new Environment(this.globalEnv);
    for (let i = 0; i < action.params.length; i++) {
      callEnv.defineLocal(action.params[i], await this._evalExpr(argExprs[i], env));
    }

    try {
      await this._execBlock(action.body, callEnv);
    } catch (sig) {
      if (sig instanceof ReturnSignal) return sig.value;
      throw sig;
    }
    return null;
  }

  async _evalExpr(expr, env) {
    switch (expr.type) {
      case 'LiteralExpr':
        return expr.value;

      case 'StringExpr':
        return this._interpolate(expr.template, env, expr.line, expr.raw);

      case 'VariableExpr':
        return env.get(expr.name, expr.line, expr.raw);

      case 'PropertyAccessExpr': {
        const obj = await this._evalExpr(expr.target, env);
        return this._getProperty(obj, expr.attr, expr.line, expr.raw);
      }

      case 'ListLiteralExpr': {
        const items = [];
        for (const item of expr.items) {
          items.push(await this._evalExpr(item, env));
        }
        return items;
      }

      case 'RecordLiteralExpr': {
        const obj = {};
        for (const entry of expr.entries) {
          obj[entry.key] = await this._evalExpr(entry.value, env);
        }
        return obj;
      }

      case 'HelperExpr': {
        const target = await this._evalExpr(expr.target, env);
        if (expr.fn === 'length') {
          if (Array.isArray(target) || typeof target === 'string') return target.length;
          if (target && typeof target === 'object') return Object.keys(target).length;
          throw new EngRuntimeError(`Cannot get length of "${formatValue(target)}".`, {
            lineNumber: expr.line,
            sourceLine: expr.raw,
          });
        }
        if (expr.fn === 'first') {
          if (!Array.isArray(target) || target.length === 0) {
            throw new EngRuntimeError('Cannot get first item because the list is empty or not a list.', {
              lineNumber: expr.line,
              sourceLine: expr.raw,
            });
          }
          return target[0];
        }
        if (expr.fn === 'last') {
          if (!Array.isArray(target) || target.length === 0) {
            throw new EngRuntimeError('Cannot get last item because the list is empty or not a list.', {
              lineNumber: expr.line,
              sourceLine: expr.raw,
            });
          }
          return target[target.length - 1];
        }
        if (expr.fn === 'upper') return formatValue(target).toUpperCase();
        if (expr.fn === 'lower') return formatValue(target).toLowerCase();
        break;
      }

      case 'RandomNumberExpr': {
        const lo = await this._evalExpr(expr.low, env);
        const hi = await this._evalExpr(expr.high, env);
        if (!isRealNumber(lo) || !isRealNumber(hi)) {
          throw new EngRuntimeError('Random number bounds must be numbers.', {
            lineNumber: expr.line,
            sourceLine: expr.raw,
          });
        }
        let loI = Math.floor(lo);
        let hiI = Math.floor(hi);
        if (loI > hiI) [loI, hiI] = [hiI, loI];
        return Math.floor(Math.random() * (hiI - loI + 1)) + loI;
      }

      case 'RandomItemExpr': {
        const coll = await this._evalExpr(expr.collection, env);
        if (!Array.isArray(coll) || coll.length === 0) {
          throw new EngRuntimeError(
            'Cannot pick a random item because the list is empty or not a list.',
            { lineNumber: expr.line, sourceLine: expr.raw }
          );
        }
        return coll[Math.floor(Math.random() * coll.length)];
      }

      case 'ActionCallExpr':
        return this._callAction(expr.name, expr.args, env, expr.line, expr.raw);

      case 'UnaryOpExpr': {
        const val = await this._evalExpr(expr.operand, env);
        if (expr.op === '-') {
          if (!isRealNumber(val)) {
            throw new EngRuntimeError(`Cannot negate "${formatValue(val)}".`, {
              lineNumber: expr.line,
              sourceLine: expr.raw,
            });
          }
          return -val;
        }
        if (expr.op === 'not') {
          return !this._isTruthy(val);
        }
        break;
      }

      case 'BinaryOpExpr': {
        const left = await this._evalExpr(expr.left, env);
        const right = await this._evalExpr(expr.right, env);
        return this._evalBinary(expr.op, left, right, expr.line, expr.raw);
      }

      case 'ComparisonExpr': {
        const left = await this._evalExpr(expr.left, env);
        const right = await this._evalExpr(expr.right, env);
        return this._evalComparison(expr.op, left, right, expr.line, expr.raw);
      }

      case 'LogicalExpr': {
        const left = await this._evalExpr(expr.left, env);
        if (expr.op === 'and') {
          return this._isTruthy(left) && this._isTruthy(await this._evalExpr(expr.right, env));
        }
        if (expr.op === 'or') {
          return this._isTruthy(left) || this._isTruthy(await this._evalExpr(expr.right, env));
        }
        break;
      }
    }

    throw new EngRuntimeError(`Could not evaluate expression: ${expr.type}`, {
      lineNumber: expr.line,
      sourceLine: expr.raw,
    });
  }

  _evalBinary(op, left, right, line, raw) {
    if (op === '+' && (typeof left === 'string' || typeof right === 'string')) {
      return formatValue(left) + formatValue(right);
    }
    if (!isRealNumber(left) || !isRealNumber(right)) {
      throw new EngRuntimeError(
        `Cannot do "${op}" between "${formatValue(left)}" and "${formatValue(right)}".`,
        { lineNumber: line, sourceLine: raw }
      );
    }
    if (op === '+') return left + right;
    if (op === '-') return left - right;
    if (op === '*') return left * right;
    if (op === '/') {
      if (right === 0) {
        throw new EngRuntimeError('You cannot divide by zero!', { lineNumber: line, sourceLine: raw });
      }
      return left / right;
    }
    if (op === '%') {
      if (right === 0) {
        throw new EngRuntimeError('You cannot divide by zero!', { lineNumber: line, sourceLine: raw });
      }
      return left % right;
    }
    throw new EngRuntimeError(`Unknown operator "${op}".`, { lineNumber: line, sourceLine: raw });
  }

  _evalComparison(op, left, right, line, raw) {
    if (op === '==') return left === right;
    if (op === '!=') return left !== right;
    if (op === 'contains') {
      if (typeof left === 'string') {
        return left.toLowerCase().includes(formatValue(right).toLowerCase());
      }
      if (Array.isArray(left)) {
        return left.includes(right);
      }
      if (left && typeof left === 'object') {
        return Object.prototype.hasOwnProperty.call(left, right);
      }
      return false;
    }
    if (typeof left !== typeof right) {
      throw new EngRuntimeError(
        `Cannot compare "${formatValue(left)}" and "${formatValue(right)}".`,
        { lineNumber: line, sourceLine: raw }
      );
    }
    if (op === '>') return left > right;
    if (op === '<') return left < right;
    if (op === '>=') return left >= right;
    if (op === '<=') return left <= right;
    return false;
  }

  _getProperty(obj, attr, line, raw) {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      if (Object.prototype.hasOwnProperty.call(obj, attr)) return obj[attr];
      const attrLow = attr.toLowerCase();
      for (const [k, v] of Object.entries(obj)) {
        if (k.toLowerCase() === attrLow) return v;
      }
      throw new EngRuntimeError(`Could not find "${attr}" in the data.`, {
        lineNumber: line,
        sourceLine: raw,
      });
    }
    throw new EngRuntimeError(`Cannot look up "${attr}" on "${formatValue(obj)}".`, {
      lineNumber: line,
      sourceLine: raw,
    });
  }

  _interpolate(template, env, line, raw) {
    return template.replace(/\{([^{}]+)\}/g, (_, inner) => {
      const low = inner.trim().toLowerCase();
      if (low.includes("'s ")) {
        const parts = low.split("'s ").map((p) => p.trim()).filter(Boolean);
        let val = env.get(parts[0], line, raw);
        for (let i = 1; i < parts.length; i++) {
          val = this._getProperty(val, parts[i], line, raw);
        }
        return formatValue(val);
      }
      if (low.includes('.')) {
        const parts = low.split('.').map((p) => p.trim()).filter(Boolean);
        let val = env.get(parts[0], line, raw);
        for (let i = 1; i < parts.length; i++) {
          val = this._getProperty(val, parts[i], line, raw);
        }
        return formatValue(val);
      }
      return formatValue(env.get(low, line, raw));
    });
  }

  _isTruthy(val) {
    if (Array.isArray(val)) return val.length > 0;
    return Boolean(val);
  }
}

export async function runSource(source, options = {}) {
  const program = parseSource(source);
  const interp = new EngInterpreter(options);
  await interp.execute(program);
  return interp;
}
