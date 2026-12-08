/**
 * Built-in workspace files and interactive ENG Language Guide data.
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
        say "You got it in {tries} tries! The number was {secret}."
        set won to yes
        stop loop
    otherwise if guess is less than secret:
        say "Too low! Try a bigger number."
    otherwise:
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

export const GUIDE_SECTIONS = [
  {
    title: 'Variables & Memory',
    desc: 'Store numbers, text, yes/no values, or lists using natural phrasing.',
    snippets: [
      { label: 'Remember a value', code: 'remember score is 0\nset name to "Alex"\nlet is_ready be yes' },
      { label: 'Inline math', code: 'set total to price + tax\ncreate area as width * height' },
    ],
  },
  {
    title: 'Math & Updating',
    desc: 'Update numbers or pick random numbers without symbols.',
    snippets: [
      { label: 'Math updates', code: 'add 10 to score\nsubtract 2 from score\nmultiply score by 2\ndivide score by 4' },
      { label: 'Random number', code: 'pick a random number from 1 to 100 as lucky\nsay "Lucky number: {lucky}"' },
    ],
  },
  {
    title: 'Talking to the User',
    desc: 'Show messages with {variable} interpolation, ask questions, or pause.',
    snippets: [
      { label: 'Output & Input', code: 'ask "What is your name?" and remember it as name\nsay "Nice to meet you, {name}!"' },
      { label: 'Wait / Pause', code: 'say "Thinking..."\nwait 1 second\nsay "Done!"' },
    ],
  },
  {
    title: 'Lists (Collections)',
    desc: 'Create lists, add/remove items, pick random items, and loop over them.',
    snippets: [
      {
        label: 'List operations',
        code: 'remember fruits is a list of "apple", "banana"\nadd "cherry" to fruits\nremove "banana" from fruits\nfor each fruit in fruits:\n    say "I like {fruit}!"',
      },
    ],
  },
  {
    title: 'Decisions (If / Otherwise)',
    desc: 'Compare values using plain English: is, is not, is greater than, is at least, contains, and, or, not.',
    snippets: [
      {
        label: 'If / Otherwise',
        code: 'if score is greater than 100:\n    say "High score!"\notherwise if score is at least 50:\n    say "Good job!"\notherwise:\n    say "Keep trying!"',
      },
    ],
  },
  {
    title: 'Loops (Repeating)',
    desc: 'Repeat a fixed number of times or while a condition is true.',
    snippets: [
      { label: 'Repeat N times', code: 'repeat 5 times:\n    say "Hip hip hooray!"' },
      { label: 'Repeat while', code: 'remember n is 1\nrepeat while n is at most 5:\n    say "Count: {n}"\n    add 1 to n' },
    ],
  },
  {
    title: 'Custom Actions (Functions)',
    desc: 'Define reusable steps with "to ..." and return values with "give back".',
    snippets: [
      {
        label: 'Define & call action',
        code: 'to double_number with x:\n    give back x * 2\n\nset result to double_number with 21\nsay "Result: {result}"',
      },
    ],
  },
  {
    title: 'Web API & Discord Bots',
    desc: 'Build routes and chat bots in English — and test them right in the Simulator tab!',
    snippets: [
      {
        label: 'Web route',
        code: 'start a web server on port 8080\n\nwhen someone visits "/hello/{name}":\n    send back "Hello, {name}!"',
      },
      {
        label: 'Discord command',
        code: 'connect to discord with token from environment "DISCORD_TOKEN"\n\nwhen someone says "ping" in chat:\n    reply with "Pong, {author}!"',
      },
    ],
  },
];
