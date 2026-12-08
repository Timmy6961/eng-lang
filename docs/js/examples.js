/**
 * Built-in workspace files, Interactive ENG Lessons, and ENG Language Guide data.
 */

export const DEFAULT_FILES = {
  'examples/hello.eng': `# Welcome to ENG — the plain-English programming language!
note: Capitalization doesn't matter outside quotes, and trailing periods are optional.

Remember that name is "Alex".
Set price to 12.
Let tax be 3.
Create total as price + tax.

Say "Hello, {name}! Welcome to ENG."
Display "Your item costs {price} plus {tax} tax, for a total of {total}."

Remember score is 5.
Add 10 to score.
Multiply score by 2.
Say "Your bonus score is now {score}!"

If score is greater than 25:
    Say "Amazing job, {name}! You unlocked Gold Tier."
Otherwise if score is at least 15:
    Say "Nice work! You unlocked Silver Tier."
Otherwise:
    Say "Keep practicing, you've got this!"

Remember snacks is a list of "apple", "granola", "chocolate".
Add "pretzels" to snacks.
Say "Packing snacks:"
For each snack in snacks:
    Say "  - {snack}"
`,

  'examples/canvas_art.eng': `# Drawing & Sound in Plain English!
# Click Run (Ctrl+Enter) to see your art in the CANVAS tab!

clear the screen
set background to "#0f172a"

# Draw a golden sun & sky scene
draw a "#facc15" circle at 390, 55 with size 32
draw a "#1e3a8a" rectangle at 0, 145 with width 480 and height 95
draw a "#22c55e" rectangle at 0, 130 with width 480 and height 24

# Draw a cozy house
draw a "#e2e8f0" rectangle at 150, 75 with width 110 and height 65
draw a "#ef4444" line from 140, 75 to 205, 35
draw a "#ef4444" line from 205, 35 to 270, 75
draw a "#38bdf8" rectangle at 170, 92 with width 26 and height 22
draw a "#92400e" rectangle at 212, 96 with width 24 and height 44

draw text "Built in ENG!" at 16, 28 in "#f8fafc"
play a "chime" sound
say "Canvas art complete!"
`,

  'examples/rpg_record.eng': `# Records, Text/List Helpers & Persistent Storage in ENG!

remember hero is a record with name "nova", health 100, coins 25
remember backpack is a list of "torch", "apple", "sword"

sort backpack
set hero_upper to uppercase of hero.name
set item_count to length of backpack
set top_item to first item of backpack

say "Hero: {hero_upper} | HP: {hero's health} | Coins: {hero.coins}"
say "Backpack ({item_count} items): {backpack}"
say "First item ready: {top_item}"

# Take damage and collect treasure
set hero's health to 85
set hero's coins to 75
say "After battle -> HP: {hero.health}, Coins: {hero.coins}"

# Save progress to browser storage
save hero to storage
play a "win" sound
say "Saved hero progress to storage!"
`,

  'examples/helpers.eng': `# Reusable helper actions — imported by examples/import_demo.eng!

to banner with title:
    set loud to uppercase of title
    say "=== {loud} ==="

to double_value with n:
    give back n * 2
`,

  'examples/import_demo.eng': `# Multi-File Imports in ENG!
# Pulls custom actions from examples/helpers.eng

use actions from "examples/helpers.eng"

do banner with "multi-file eng app"
set result to double_value with 21
say "Double 21 is {result}!"
`,

  'examples/guessing_game.eng': `# Number Guessing Game in plain English!
# Click Run (Ctrl+Enter) and type your guesses in the Terminal below!

say "Welcome to the ENG Number Guessing Game!"
say "I'm thinking of a number between 1 and 20."

pick a random number from 1 to 20 as secret
remember tries is 0
remember won is no

repeat while won is no:
    ask "Take a guess:" and remember it as guess
    increase tries by 1

    if guess is secret:
        play a "win" sound
        say "You got it in {tries} tries! The number was {secret}."
        set won to yes
        stop loop
    otherwise if guess is less than secret:
        play a "pop" sound
        say "Too low! Try a bigger number."
    otherwise:
        play a "pop" sound
        say "Too high! Try a smaller number."
`,

  'examples/actions_demo.eng': `# Custom Reusable Actions (Functions) & Loops in ENG

to greet with person:
    say "Welcome, {person}!"

to calculate_total with price and tax_rate:
    remember tax is price * tax_rate
    give back price + tax

to countdown with start:
    remember n is start
    repeat while n is greater than 0:
        say "{n}..."
        decrease n by 1
    say "Liftoff!"

do greet with "Sam"
do greet with "Jordan"

set bill to calculate_total with 40 and 0.15
say "Your total bill with 15% tax is: {bill}"

say ""
say "Starting countdown:"
do countdown with 5
`,

  'examples/web_api.eng': `# A working REST API server in ~10 lines of plain English!
# Click Run (Ctrl+Enter) — then test routes live in the Simulator panel below!

start a web server on port 8080

when someone visits "/":
    send back "Welcome to the ENG Web API! Try visiting /hello/YourName or /quote"

when someone visits "/hello/{name}":
    send back "Hello, {name}! This response was built in plain English."

when someone visits "/quote":
    remember quotes is a list of "Keep it simple.", "Anyone can code in English.", "Small steps build big things."
    pick a random item from quotes as chosen
    send back chosen
`,

  'examples/discord_bot.eng': `# A working Discord bot in ~12 lines of plain English!
# Click Run (Ctrl+Enter) — then chat with your bot live in the Simulator panel below!

connect to discord with token from environment "DISCORD_TOKEN"

when someone says "ping" in chat:
    reply with "Pong! Hello, {author}!"

when someone sends a message starting with "!dice" in chat:
    pick a random number from 1 to 6 as roll
    reply with "{author} rolled a {roll}!"

when someone sends a message starting with "!hello" in chat:
    reply with "Hey {author}, you said: {message}"
`,

  'examples/catch_the_star.eng': `# Playable Mini-Game: Catch the Star!
# Click Run, then use Arrow Keys (or the on-screen D-pad) to catch the gold star!

remember player_x is 240
remember player_y is 120
remember star_x is 120
remember star_y is 90
remember score is 0

to draw_game:
    clear the screen
    set background to "#0f172a"
    draw a "#facc15" circle at star_x, star_y with size 14
    draw a "#38bdf8" circle at player_x, player_y with size 20
    draw text "Score: {score}  |  Use Arrow Keys!" at 14, 26 in "#f8fafc"

to check_catch:
    set dx to player_x - star_x
    set dy to player_y - star_y
    if dx is greater than -30 and dx is less than 30 and dy is greater than -30 and dy is less than 30:
        add 1 to score
        play a "win" sound
        pick a random number from 40 to 440 as star_x
        pick a random number from 45 to 205 as star_y
        say "Caught a star! Score: {score}"

do draw_game

when the user presses "left":
    subtract 18 from player_x
    if player_x is less than 20:
        set player_x to 20
    do check_catch
    do draw_game

when the user presses "right":
    add 18 to player_x
    if player_x is greater than 460:
        set player_x to 460
    do check_catch
    do draw_game

when the user presses "up":
    subtract 18 from player_y
    if player_y is less than 20:
        set player_y to 20
    do check_catch
    do draw_game

when the user presses "down":
    add 18 to player_y
    if player_y is greater than 220:
        set player_y to 220
    do check_catch
    do draw_game
`,

  'examples/pixel_painter.eng': `# Interactive Canvas Painter!
# Click Run, then click anywhere on the Canvas to paint colorful dots!

remember colors is a list of "#38bdf8", "#facc15", "#4ade80", "#f472b6", "#fb923c"
remember dots is 0

clear the screen
set background to "#0f172a"
draw text "Click anywhere on the canvas to paint!" at 70, 125 in "#94a3b8"

when the user clicks the canvas:
    if dots is 0:
        clear the screen
        set background to "#0f172a"
    add 1 to dots
    pick a random item from colors as brush
    pick a random number from 10 to 26 as radius
    draw a brush circle at mouse_x, mouse_y with size radius
    play a "pop" sound
`,

  'examples/live_joke_api.eng': `# Real Live Public Web API Demo!
# Fetches a real random joke from the internet in 1 line of plain English.

say "Fetching a fresh joke from the web..."
get data from "https://official-joke-api.appspot.com/random_joke" as joke

say ""
say "{joke.setup}"
speak "{joke.setup}"
wait 2 seconds

say "{joke.punchline}"
speak "{joke.punchline}"
play a "chime" sound
`,

  'examples/study_timer.eng': `# Voice Study / Focus Countdown Timer in ENG!
# Change seconds_left to 1500 for a full 25-minute Pomodoro timer.

remember seconds_left is 5
say "Focus timer started for {seconds_left} seconds!"
speak "Focus timer started!"

repeat while seconds_left is greater than 0:
    say "  {seconds_left} seconds remaining..."
    wait 1 second
    decrease seconds_left by 1

play a "win" sound
speak "Time is up! Great focus session!"
say "Time is up! Great focus session!"
`,

  'examples/quiz_game.eng': `# Interactive ENG Trivia Quiz Game!

remember score is 0
say "=== Welcome to the ENG Trivia Quiz ==="

ask "1. What is 9 * 8?" and remember it as a1
if a1 is 72:
    say "Correct!"
    add 1 to score
    play a "win" sound
otherwise:
    say "Close! 9 * 8 is 72."
    play a "error" sound

ask "2. Which planet is known as the Red Planet?" and remember it as a2
set a2_low to lowercase of a2
if a2_low contains "mars":
    say "Correct!"
    add 1 to score
    play a "win" sound
otherwise:
    say "It is Mars!"
    play a "error" sound

say ""
say "Final Score: {score} / 2"
`,

  'playground.eng': `# Your ENG Playground
# Write plain English sentences and press Ctrl+Enter (or click Run) to execute!

remember creator is "You"
remember languages is a list of "English", "ENG"

say "Hello from ENG Studio!"
say "Built for {creator}."

for each lang in languages:
    say "  * Coding in {lang}!"
`,
};

export const WELCOME_TEMPLATES = [
  {
    file: 'examples/catch_the_star.eng',
    tag: 'PLAYABLE GAME',
    title: 'Catch the Star',
    desc: 'Move with Arrow keys or D-pad on the Canvas to catch stars with live sound effects.',
  },
  {
    file: 'examples/live_joke_api.eng',
    tag: 'LIVE WEB API',
    title: 'Random Joke Fetcher',
    desc: 'Fetches real JSON from a public API in 1 line of English and reads the joke out loud.',
  },
  {
    file: 'examples/pixel_painter.eng',
    tag: 'INTERACTIVE ART',
    title: 'Canvas Pixel Painter',
    desc: 'Click anywhere on the Canvas to paint colorful shapes with randomized brush sizes.',
  },
  {
    file: 'examples/discord_bot.eng',
    tag: 'BOT SIMULATOR',
    title: 'Discord Bot in 12 Lines',
    desc: 'Build chat commands in plain English and test them live in the built-in Simulator.',
  },
];

export const LESSONS = [
  {
    id: 'lesson-1',
    title: '1. Say Hello with Variables',
    goal: 'Create a variable called `name` and print a greeting that includes "Hello" and your name.',
    starter: `# Lesson 1: Say Hello\n# 1. Remember a variable called name\n# 2. Say "Hello, {name}!"\n\nremember name is "Alex"\n`,
    validate: ({ output, env }) => {
      if (!env.has('name')) return 'Define a variable called `name` (e.g. `remember name is "Alex"`).';
      const joined = output.join('\n').toLowerCase();
      if (!joined.includes('hello')) return 'Make sure your program outputs a greeting containing "Hello".';
      return true;
    },
  },
  {
    id: 'lesson-2',
    title: '2. Score & Decisions',
    goal: 'Start `score` at 10, add 15 to it, and use an `if` block to say "Winner!" when score is at least 20.',
    starter: `# Lesson 2: Score & Decisions\nremember score is 10\n# Add 15 to score, then check if score is at least 20:\n`,
    validate: ({ output, env }) => {
      if (!env.has('score') || env.get('score') < 20) return 'Update `score` so it is at least 20.';
      if (!output.some((l) => l.toLowerCase().includes('winner'))) return 'Say "Winner!" inside your `if` block.';
      return true;
    },
  },
  {
    id: 'lesson-3',
    title: '3. Lists & Length Helper',
    goal: 'Create a list `fruits` with at least 3 items, sort it, and store `length of fruits` in `total`.',
    starter: `# Lesson 3: Lists & Helpers\nremember fruits is a list of "cherry", "apple", "banana"\n# Sort fruits and set total to length of fruits\n`,
    validate: ({ env }) => {
      if (!env.has('fruits') || !Array.isArray(env.get('fruits')) || env.get('fruits').length < 3) {
        return 'Create a list `fruits` with at least 3 items.';
      }
      if (!env.has('total') || env.get('total') !== env.get('fruits').length) {
        return 'Set `total` to `length of fruits`.';
      }
      return true;
    },
  },
  {
    id: 'lesson-4',
    title: '4. Player Record',
    goal: 'Create a record `player` with `name` and `health`, then update `player\'s health` to 50.',
    starter: `# Lesson 4: Records\nremember player is a record with name "Alex", health 100\n# Update player's health to 50 and say it!\n`,
    validate: ({ env }) => {
      if (!env.has('player')) return 'Define a record called `player`.';
      const p = env.get('player');
      if (!p || typeof p !== 'object' || Array.isArray(p)) return '`player` should be a record.';
      if (p.health !== 50) return "Set `player's health` to 50.";
      return true;
    },
  },
  {
    id: 'lesson-5',
    title: '5. Reusable Action',
    goal: 'Define an action `triple` with `n` that gives back `n * 3`, and save `triple with 7` into `answer`.',
    starter: `# Lesson 5: Custom Action\nto triple with n:\n    give back n * 3\n\n# Call triple with 7 and store it in answer\n`,
    validate: ({ env }) => {
      if (!env.has('answer') || env.get('answer') !== 21) return 'Set `answer` to `triple with 7` (should equal 21).';
      return true;
    },
  },
  {
    id: 'lesson-6',
    title: '6. Canvas Artist',
    goal: 'Draw at least one circle and one rectangle on the Canvas using `draw a ...`.',
    starter: `# Lesson 6: Canvas Artist\nclear the screen\nset background to "#0f172a"\n# Draw a circle and a rectangle below:\n`,
    validate: ({ canvasCommands }) => {
      const hasCircle = canvasCommands.some((c) => c.cmd === 'circle');
      const hasRect = canvasCommands.some((c) => c.cmd === 'rect');
      if (!hasCircle || !hasRect) return 'Draw both a circle (`draw a "blue" circle at ...`) and a rectangle (`draw a "gold" rectangle at ...`).';
      return true;
    },
  },
];

export const GUIDE_SECTIONS = [
  {
    title: 'Variables & Records',
    desc: 'Store numbers, text, yes/no values, lists, or structured records.',
    snippets: [
      { label: 'Variables', code: 'remember score is 0\nset name to "Alex"\nlet is_ready be yes' },
      { label: 'Record (Object)', code: 'remember player is a record with name "Alex", health 100\nset player\'s health to 85\nsay "{player.name}: {player\'s health}"' },
    ],
  },
  {
    title: 'Canvas Drawing & Audio',
    desc: 'Draw shapes on the live Canvas tab, speak text aloud, or play synth sound effects.',
    snippets: [
      { label: 'Draw shapes', code: 'clear the screen\nset background to "#0f172a"\ndraw a "dodgerblue" circle at 160, 100 with size 40\ndraw a "gold" rectangle at 240, 70 with width 100 and height 60' },
      { label: 'Speak & Sound', code: 'speak "Hello from ENG!"\nplay a "win" sound' },
    ],
  },
  {
    title: 'Text & List Helpers',
    desc: 'Count items, grab first/last, change case, sort, or reverse lists.',
    snippets: [
      { label: 'List & Text helpers', code: 'remember fruits is a list of "cherry", "apple", "banana"\nsort fruits\nset count to length of fruits\nset loud to uppercase of "hello"\nsay "{count} items, loud={loud}"' },
    ],
  },
  {
    title: 'Storage & Multi-File Imports',
    desc: 'Persist data across runs or reuse actions from another `.eng` file.',
    snippets: [
      { label: 'Save & Load', code: 'remember highscore is 250\nsave highscore to storage\nload highscore from storage' },
      { label: 'Import file', code: 'use actions from "examples/helpers.eng"\ndo banner with "hello"' },
    ],
  },
  {
    title: 'Decisions & Loops',
    desc: 'Compare in plain English (`is`, `is greater than`, `contains`, `and`, `or`) and repeat blocks.',
    snippets: [
      { label: 'If / Otherwise', code: 'if score is greater than 100:\n    say "High score!"\notherwise:\n    say "Keep trying!"' },
      { label: 'Repeat loop', code: 'repeat 3 times:\n    say "Hip hip hooray!"' },
    ],
  },
  {
    title: 'Custom Actions (Functions)',
    desc: 'Define reusable steps with `to ...` and return values with `give back`.',
    snippets: [
      { label: 'Define & call', code: 'to double_number with x:\n    give back x * 2\n\nset result to double_number with 21\nsay "Result: {result}"' },
    ],
  },
  {
    title: 'Web API & Discord Bots',
    desc: 'Test HTTP routes and Discord chat bots live in the Simulator tab.',
    snippets: [
      { label: 'Web route', code: 'start a web server on port 8080\n\nwhen someone visits "/hello/{name}":\n    send back "Hello, {name}!"' },
      { label: 'Discord command', code: 'connect to discord with token from environment "DISCORD_TOKEN"\n\nwhen someone says "ping" in chat:\n    reply with "Pong, {author}!"' },
    ],
  },
];
