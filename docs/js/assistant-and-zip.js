/**
 * ENG Assistant (Plain-English -> ENG Generator & AST Code Explainer)
 * + Zero-Dependency Client-Side Workspace ZIP Exporter.
 */

import { parseSource } from './eng-engine.js';

// ---------------------------------------------------------------------------
// Offline Plain-English -> ENG Generator + Optional BYO Gemini API Key
// ---------------------------------------------------------------------------

export async function generateEngFromEnglish(prompt, geminiApiKey = '') {
  const clean = (prompt || '').trim();
  if (!clean) {
    return '# Describe what you want to build above!';
  }

  // Optional Bring-Your-Own Gemini API key
  if (geminiApiKey && geminiApiKey.trim()) {
    try {
      const sysPrompt = `You are an expert in ENG, a plain-English programming language.
Output ONLY valid .eng code (no markdown fences, no explanations).
Valid ENG syntax examples:
- remember score is 0
- set name to "Alex"
- remember player is a record with name "Alex", health 100
- remember items is a list of "apple", "banana"
- add 5 to score / subtract 2 from score / multiply score by 2
- say "Hello, {name}!" / speak "Hello!" / play a "win" sound
- ask "Name?" and remember it as name
- wait 1 second
- if score is greater than 10: / otherwise:
- repeat 5 times: / repeat while n is greater than 0: / for each item in items:
- to greet with person: / give back result / do greet with "Sam"
- clear the screen / set background to "#0f172a" / draw a "gold" circle at 160, 100 with size 30 / draw a "blue" rectangle at 20, 40 with width 80 and height 40 / draw text "Hi" at 20, 30 in "white"
- when the user presses "right": / when the user clicks the canvas: / every 50 milliseconds:
- get data from "https://official-joke-api.appspot.com/random_joke" as joke
- start a web server on port 8080 / when someone visits "/hello/{name}": / send back "Hi {name}"
- connect to discord with token from environment "DISCORD_TOKEN" / when someone says "ping" in chat: / reply with "Pong!"`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${sysPrompt}\n\nUser request: ${clean}` }] }],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const stripped = text.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim();
        if (stripped) return stripped;
      }
    } catch {
      // Fall through to offline smart generator
    }
  }

  return generateOfflineEng(clean);
}

function generateOfflineEng(prompt) {
  const low = prompt.toLowerCase();

  // Timer / Countdown
  if (low.includes('countdown') || low.includes('timer') || low.includes('pomodoro')) {
    const numMatch = low.match(/\b(\d+)\b/);
    const secs = numMatch ? Math.min(60, Math.max(1, parseInt(numMatch[1], 10))) : 5;
    return `# ${prompt}
remember seconds_left is ${secs}
say "Starting timer for {seconds_left} seconds..."

repeat while seconds_left is greater than 0:
    say "{seconds_left}..."
    wait 1 second
    decrease seconds_left by 1

play a "win" sound
speak "Time is up!"
say "Time is up!"`;
  }

  // Game / Move / Catch / Snake
  if (low.includes('game') || low.includes('arrow') || low.includes('move') || low.includes('catch') || low.includes('clicker')) {
    return `# ${prompt}
remember x is 240
remember y is 120
remember score is 0

to redraw:
    clear the screen
    set background to "#0f172a"
    draw a "#38bdf8" circle at x, y with size 22
    draw text "Score: {score} (Use Arrow Keys or Click)" at 12, 26 in "#f8fafc"

do redraw

when the user presses "left":
    subtract 15 from x
    do redraw

when the user presses "right":
    add 15 to x
    do redraw

when the user presses "up":
    subtract 15 from y
    do redraw

when the user presses "down":
    add 15 to y
    do redraw

when the user clicks the canvas:
    add 1 to score
    set x to mouse_x
    set y to mouse_y
    play a "pop" sound
    do redraw`;
  }

  // Draw / Canvas / Art
  if (low.includes('draw') || low.includes('canvas') || low.includes('circle') || low.includes('square') || low.includes('art')) {
    return `# ${prompt}
clear the screen
set background to "#0f172a"
draw a "gold" circle at 240, 120 with size 45
draw a "dodgerblue" rectangle at 60, 175 with width 360 and height 30
draw text "Drawn in ENG!" at 165, 42 in "white"
play a "chime" sound`;
  }

  // Joke / Weather / API / Fetch
  if (low.includes('api') || low.includes('joke') || low.includes('fetch') || low.includes('weather')) {
    return `# ${prompt}
say "Fetching a random joke..."
get data from "https://official-joke-api.appspot.com/random_joke" as joke
say "{joke.setup}"
wait 2 seconds
say "{joke.punchline}"
play a "chime" sound`;
  }

  // Discord bot
  if (low.includes('discord') || low.includes('bot')) {
    return `# ${prompt}
connect to discord with token from environment "DISCORD_TOKEN"

when someone says "ping" in chat:
    reply with "Pong, {author}!"

when someone sends a message starting with "!roll" in chat:
    pick a random number from 1 to 6 as roll
    reply with "{author} rolled a {roll}!"`;
  }

  // Web server / REST API
  if (low.includes('server') || low.includes('website') || low.includes('route')) {
    return `# ${prompt}
start a web server on port 8080

when someone visits "/":
    send back "Hello from my ENG Web Server!"

when someone visits "/hello/{name}":
    send back "Welcome, {name}!"`;
  }

  // Quiz / Trivia
  if (low.includes('quiz') || low.includes('trivia') || low.includes('question')) {
    return `# ${prompt}
remember score is 0

ask "What is 7 * 6?" and remember it as q1
if q1 is 42:
    say "Correct!"
    add 1 to score
    play a "win" sound
otherwise:
    say "Almost! The answer is 42."

ask "What language are we coding in?" and remember it as q2
set q2_up to uppercase of q2
if q2_up is "ENG":
    say "Correct!"
    add 1 to score
    play a "win" sound
otherwise:
    say "It's ENG!"

say "Final score: {score} / 2"`;
  }

  // Record / Player / Character
  if (low.includes('record') || low.includes('player') || low.includes('character') || low.includes('object')) {
    return `# ${prompt}
remember player is a record with name "Alex", health 100, level 1
say "Player: {player.name} | HP: {player.health} | Level: {player.level}"
set player's level to 2
say "Leveled up to {player's level}!"`;
  }

  // Default custom starter
  return `# ${prompt}
remember message is "Hello from ENG!"
remember count is 3

repeat count times:
    say message

play a "chime" sound`;
}

// ---------------------------------------------------------------------------
// AST-Based Plain-English Code Explainer
// ---------------------------------------------------------------------------

export function explainEngProgram(source) {
  let program;
  try {
    program = parseSource(source);
  } catch (err) {
    return [`This file has a syntax issue on line ${err.lineNumber || 1}: ${err.engMessage || err.message}`];
  }

  const lines = [];
  const summarize = (stmt) => {
    switch (stmt.type) {
      case 'AssignStmt':
        return `Saves a value into the variable \`${stmt.name}\` (line ${stmt.line}).`;
      case 'SetPropertyStmt':
        return `Updates \`${stmt.target}.${stmt.attr}\` (line ${stmt.line}).`;
      case 'UpdateVarStmt':
        return `Updates \`${stmt.target}\` using \`${stmt.op}\` (line ${stmt.line}).`;
      case 'SayStmt':
        return `Prints output to the Terminal (line ${stmt.line}).`;
      case 'SpeakStmt':
        return `Speaks text out loud using speech synthesis (line ${stmt.line}).`;
      case 'PlaySoundStmt':
        return `Plays a synthesized sound effect (line ${stmt.line}).`;
      case 'AskStmt':
        return `Asks the user a question and stores the answer in \`${stmt.target}\` (line ${stmt.line}).`;
      case 'IfStmt':
        return `Checks a condition with ${stmt.branches.length} branch(es) (line ${stmt.line}).`;
      case 'RepeatTimesStmt':
        return `Repeats a block of ${stmt.body.length} instruction(s) multiple times (line ${stmt.line}).`;
      case 'WhileStmt':
        return `Loops while a condition remains true (line ${stmt.line}).`;
      case 'ForEachStmt':
        return `Loops over every \`${stmt.itemVar}\` in a list (line ${stmt.line}).`;
      case 'ActionDefStmt':
        return `Defines a reusable action \`${stmt.name}\`${stmt.params.length ? ` taking (${stmt.params.join(', ')})` : ''} (line ${stmt.line}).`;
      case 'ActionCallStmt':
        return `Runs the custom action \`${stmt.name}\` (line ${stmt.line}).`;
      case 'CanvasCmdStmt':
        return `Draws on the Canvas (\`${stmt.cmd}\`, line ${stmt.line}).`;
      case 'KeyPressEventStmt':
        return `Listens for the \`"${stmt.key}"\` key press (line ${stmt.line}).`;
      case 'CanvasClickEventStmt':
        return `Listens for clicks on the Canvas with \`mouse_x\` and \`mouse_y\` (line ${stmt.line}).`;
      case 'IntervalLoopStmt':
        return `Runs a live game loop every interval (line ${stmt.line}).`;
      case 'HttpGetStmt':
        return `Fetches live data from a web API into \`${stmt.target}\` (line ${stmt.line}).`;
      case 'StartWebServerStmt':
        return `Starts a Web API server (line ${stmt.line}).`;
      case 'WebRouteStmt':
        return `Handles HTTP GET requests to \`${stmt.route}\` (line ${stmt.line}).`;
      case 'DiscordConnectStmt':
        return `Connects a Discord bot (line ${stmt.line}).`;
      case 'DiscordOnMessageStmt':
        return `Listens in Discord chat for \`"${stmt.trigger}"\` (line ${stmt.line}).`;
      case 'StorageSaveStmt':
        return `Saves \`${stmt.key}\` to persistent storage (line ${stmt.line}).`;
      case 'StorageLoadStmt':
        return `Loads \`${stmt.key}\` from persistent storage (line ${stmt.line}).`;
      case 'ImportStmt':
        return `Imports actions and variables from another .eng file (line ${stmt.line}).`;
      case 'ListTransformStmt':
        return `Transforms list \`${stmt.target}\` with \`${stmt.op}\` (line ${stmt.line}).`;
      default:
        return `Runs ${stmt.type} (line ${stmt.line}).`;
    }
  };

  for (const stmt of program.statements) {
    lines.push(summarize(stmt));
  }
  return lines.length > 0 ? lines : ['This file is currently empty or only contains comments.'];
}

// ---------------------------------------------------------------------------
// Zero-Dependency Client-Side ZIP Generator (STORE method + CRC32)
// ---------------------------------------------------------------------------

const crcTable = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function downloadWorkspaceZip(filesObj) {
  const enc = new TextEncoder();
  const entries = [];

  const allFiles = {
    'README.txt': `ENG Studio Workspace Export
===========================
1. Install ENG locally (Python 3.11+):
   git clone https://github.com/Timmy6961/eng-lang.git
   cd eng-lang
   pip install -e .

2. Run any .eng file:
   eng examples/hello.eng
`,
    ...filesObj,
  };

  let offset = 0;
  const localChunks = [];
  const centralChunks = [];

  for (const [name, content] of Object.entries(allFiles)) {
    const nameBytes = enc.encode(name);
    const dataBytes = enc.encode(String(content));
    const crc = crc32(dataBytes);

    // Local file header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);

    localChunks.push(lh, dataBytes);

    // Central directory header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralChunks.push(ch);
    offset += lh.length + dataBytes.length;
    entries.push(name);
  }

  const centralSize = centralChunks.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const blob = new Blob([...localChunks, ...centralChunks, eocd], { type: 'application/zip' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'eng-workspace.zip';
  a.click();
  URL.revokeObjectURL(a.href);
}
