"""Command-line interface for the ENG programming language."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Optional

from eng import __version__
from eng.errors import EngError
from eng.interpreter import Interpreter, run_file
from eng.parser import Parser, parse_source

STARTER_TEMPLATE = """\
# My first ENG program!
note: You can write comments with '#' or 'note:'.

remember name is "Friend"
say "Hello, {name}! Welcome to ENG."

remember score is 0
add 10 to score
say "Your starting score is {score}."

if score is at least 10:
    say "You're off to a great start!"
otherwise:
    say "Keep going!"
"""

HELP_TEXT = f"""\
ENG Programming Language v{__version__}
Write programs, web APIs, and bots in plain everyday English.

Usage:
  eng <file.eng>         Run an .eng program
  eng new <file.eng>     Create a starter .eng file
  eng check <file.eng>   Check an .eng file for syntax issues without running it
  eng repl               Start interactive live mode (type English line-by-line)
  eng --version          Show ENG version
  eng --help             Show this help message
"""


def cmd_new(target: str) -> int:
    path = Path(target)
    if path.suffix.lower() != ".eng":
        path = path.with_suffix(".eng")
    if path.exists():
        print(f'File "{path}" already exists. Choose a different name or delete it first.', file=sys.stderr)
        return 1
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(STARTER_TEMPLATE, encoding="utf-8")
    print(f'Created "{path}"! Run it with:\n  eng {path}')
    return 0


def cmd_check(target: str) -> int:
    path = Path(target)
    if not path.exists():
        print(f'Oops! Could not find the file "{target}".', file=sys.stderr)
        return 1
    source = path.read_text(encoding="utf-8")
    try:
        parse_source(source)
    except EngError as err:
        print(err.format_friendly(), file=sys.stderr)
        return 1
    print(f'Looks great! No syntax problems found in "{path}".')
    return 0


def cmd_run(target: str) -> int:
    try:
        run_file(target)
    except EngError as err:
        print(err.format_friendly(), file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("\nStopped.")
        return 0
    return 0


def cmd_repl() -> int:
    print(f'ENG Interactive Mode (v{__version__})')
    print('Type plain English instructions and press Enter. Type "quit" or "exit" to leave.')
    print('Tip: For blocks ending with ":", indent the next lines with 4 spaces and press Enter on a blank line to run.\n')

    parser = Parser()
    interp = Interpreter()
    buffer: list[str] = []

    while True:
        try:
            prompt = "... " if buffer else "eng> "
            line = input(prompt)
        except EOFError:
            print()
            break
        except KeyboardInterrupt:
            print()
            buffer.clear()
            continue

        stripped = line.strip()

        if not buffer and stripped.lower() in {"quit", "exit", "bye"}:
            print("Goodbye!")
            break

        if not buffer and not stripped:
            continue

        if buffer:
            if not stripped:
                # End of multi-line block
                block_src = "\n".join(buffer)
                buffer.clear()
                _repl_exec(block_src, parser, interp)
                continue
            buffer.append(line)
            continue

        if stripped.endswith(":"):
            buffer.append(line)
            continue

        _repl_exec(line, parser, interp)

    return 0


def _repl_exec(source: str, parser: Parser, interp: Interpreter) -> None:
    try:
        program = parser.parse(source, extra_actions=set(interp.actions.keys()))
        for stmt in program.statements:
            interp.execute_statement(stmt)
    except EngError as err:
        print(err.format_friendly(), file=sys.stderr)


def main(argv: Optional[list[str]] = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)

    if not args or args[0] in {"-h", "--help", "help"}:
        print(HELP_TEXT)
        return 0

    if args[0] in {"-v", "--version", "version"}:
        print(f"eng {__version__}")
        return 0

    cmd = args[0]
    if cmd == "repl":
        return cmd_repl()

    if cmd == "new":
        if len(args) < 2:
            print("Please provide a filename, e.g.: eng new hello.eng", file=sys.stderr)
            return 1
        return cmd_new(args[1])

    if cmd == "check":
        if len(args) < 2:
            print("Please provide a filename to check, e.g.: eng check hello.eng", file=sys.stderr)
            return 1
        return cmd_check(args[1])

    return cmd_run(cmd)


if __name__ == "__main__":
    sys.exit(main())
