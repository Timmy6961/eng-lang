# ENG — The Plain-English Programming Language (`.eng`)

**Write real programs, automations, web APIs, and Discord bots in plain, everyday English — no coding experience required.**

> **Try ENG in your browser:** Open [**ENG Studio**](https://timmy6961.github.io/eng-lang/) — a full VS Code-style web IDE with ENG syntax highlighting, live terminal, interactive REPL, and Web/Discord simulator hosted on GitHub Pages (source in `docs/`).

No curly brackets `{ }`. No semicolons `;`. No `==` or `!=`. Just simple English sentences.

```eng
remember name is "Alex"
remember score is 0

add 10 to score
say "Hello, {name}! Your score is {score}."

if score is at least 10:
    say "You unlocked a bonus!"
otherwise:
    say "Keep going!"
```

---

## Quick Start (2 Minutes)

### 1. Install ENG
Make sure you have Python 3.11+ installed, then run:

- **macOS / Linux:**
  ```bash
  ./install.sh
  ```
- **Windows:**
  Double-click `install.bat` (or run `install.bat` in Command Prompt).
- **Manual install (any OS):**
  ```bash
  pip install -e .
  ```

### 2. Run Your First Program
```bash
eng examples/hello.eng
```

### 3. Try Live Interactive Mode
```bash
eng repl
```

### 4. Create & Check Your Own Programs
```bash
eng new my_app.eng      # Creates a starter .eng file
eng check my_app.eng    # Checks for typos without running
eng my_app.eng          # Runs your program!
```

---

## 3 Golden Rules of ENG

1. **Capitalization doesn't matter** (`Remember score is 0.` and `REMEMBER SCORE IS 0.` mean the same thing) — **except** inside `"double quotes"`, where your exact capitalization is kept.
2. **Periods at the end of a line are optional.** Write `say "Hi"` or `Say "Hi".` — both work!
3. **Indent blocks with 4 spaces** after any line ending with a colon `:`, just like a bulleted list on paper.
4. **Insert variables into text** by putting `{variable_name}` inside `"quotes"`.
5. **Add comments** anywhere using `# your note` or `note: your note`.

---

## 1-Page ENG Cheat Sheet

### Remembering Things (Variables)
| What you want to do | Valid English phrasings |
|---|---|
| Save a value | `remember score is 0` · `remember that score is 0` · `set score to 0` · `let score be 0` · `create score as 0` |
| Numbers | `42`, `3.14`, `-10` |
| Text | `"Hello, {name}!"` |
| Yes / No | `yes` / `true`, `no` / `false` |
| Lists | `remember fruits is a list of "apple", "banana", "cherry"` |

### Math & Updating Values
| What you want to do | Valid English phrasings |
|---|---|
| Add | `add 5 to score` · `increase score by 5` · `give score 5` |
| Subtract | `subtract 2 from score` · `decrease score by 2` · `take 2 from score` |
| Multiply / Divide | `multiply score by 2` · `divide score by 2` |
| Inline math | `set total to price + tax` · `set area to width * height` · `set half to score / 2` |
| Random number | `pick a random number from 1 to 10 as guess` · `set guess to a random number between 1 and 10` |

### Talking to the User (Input & Output)
| What you want to do | Valid English phrasings |
|---|---|
| Show text | `say "Hello!"` · `print "Hello!"` · `show "Hello!"` · `display "Hello!"` |
| Ask a question | `ask "What is your name?" and remember it as name` · `ask "Age?" as age` |
| Pause | `wait 2 seconds` · `pause for 2 seconds` |

### Lists (Collections)
```eng
remember fruits is a list of "apple", "banana", "cherry"
add "mango" to fruits
put "grape" in fruits
remove "banana" from fruits
pick a random item from fruits as snack

for each fruit in fruits:
    say "I like {fruit}!"
```

### Making Decisions (`If / Otherwise`)
```eng
if score is greater than 100 and name is not "Guest":
    say "High score!"
otherwise if score is at least 50:
    say "Good job!"
otherwise:
    say "Try again!"
```
**Comparisons:** `is`, `equals`, `is equal to`, `is not`, `does not equal`, `isn't`, `is greater than`, `is more than`, `is above`, `is less than`, `is under`, `is below`, `is at least`, `is at most`, `contains`, `includes`  
**Combining:** `and`, `or`, `not` (`else if` and `else` also work as aliases for `otherwise if` and `otherwise`.)

### Repeating Things (Loops)
```eng
repeat 5 times:
    say "Hip hip hooray!"

repeat while count is less than 10:
    add 1 to count
    if count is 5:
        stop loop
```

### Custom Reusable Actions (Functions)
```eng
to greet with person:
    say "Welcome, {person}!"

to add_numbers with first and second:
    give back first + second

do greet with "Sam"
set total to add_numbers with 7 and 8
say "Total is {total}"
```

### Real-World Power Modules

#### Fetch Data from Web APIs
```eng
get data from "https://api.example.com/weather" as weather
say "Temperature is {weather.temp} degrees!"
say "City is {weather's city}."
```

#### Build a Local Web Server / REST API (Zero Extra Installs!)
```eng
start a web server on port 8080

when someone visits "/":
    send back "Hello from ENG!"

when someone visits "/hello/{name}":
    send back "Welcome, {name}!"
```

#### Build a Discord Bot
```eng
connect to discord with token from environment "DISCORD_TOKEN"

when someone says "ping" in chat:
    reply with "Pong, {author}!"

when someone sends a message starting with "!hi" in chat:
    reply with "Hello {author}! You wrote: {message}"
```
*(Install optional Discord support with `pip install discord.py`.)*

---

## Optional Layer 2: AI Phrasing Helper

ENG runs **100% offline and instantaneously** using its built-in Layer 1 engine.

If you ever write a messy English sentence that ENG doesn't recognize yet, you can optionally set an API key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`). ENG will translate that line into canonical `.eng` syntax, cache it in `.eng_cache.json` so it never costs an API call twice, print `[ENG Hint] Interpreted as: ...`, and run it!

Without an API key, ENG simply shows a friendly plain-English tip with the closest valid phrasings.

---

## VS Code Syntax Highlighting

The `vscode-eng/` folder contains a ready-to-use VS Code extension for `.eng` files. Copy or symlink `vscode-eng` into `~/.vscode/extensions/eng-language` and restart VS Code to enable full syntax highlighting for keywords, strings, `{interpolations}`, numbers, and comments.
