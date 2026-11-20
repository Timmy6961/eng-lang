"""Friendly, human-readable error types for the ENG programming language."""

from __future__ import annotations

import difflib
from typing import Optional, Sequence

CANONICAL_EXAMPLES: list[str] = [
    'remember score is 0',
    'set name to "Alice"',
    'let total be price + tax',
    'create items as a list of "apple", "banana"',
    'add 5 to score',
    'increase score by 1',
    'subtract 2 from score',
    'decrease score by 1',
    'multiply score by 2',
    'divide score by 2',
    'pick a random number from 1 to 10 as guess',
    'say "Hello, {name}!"',
    'ask "What is your name?" and remember it as name',
    'wait 2 seconds',
    'put "cherry" in items',
    'remove "apple" from items',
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
    'get data from "https://example.com/api" as data',
    'start a web server on port 8080',
    'when someone visits "/hello/{name}":',
    'send back "Hello, {name}!"',
    'connect to discord with token from environment "DISCORD_TOKEN"',
    'when someone says "ping" in chat:',
    'when someone sends a message starting with "!hello" in chat:',
    'reply with "Pong!"',
]


def suggest_phrasings(line: str, limit: int = 3) -> list[str]:
    """Return friendly phrasing suggestions closest to the user's line."""
    cleaned = line.strip().lower()
    if not cleaned:
        return []

    first_word = cleaned.split()[0]
    keyword_hints: dict[str, list[str]] = {
        "remember": ['remember score is 0', 'remember that name is "Alice"'],
        "set": ['set score to 10', 'set total to price + tax'],
        "let": ['let score be 10', 'let name be "Alice"'],
        "create": ['create score as 0', 'create fruits as a list of "apple", "banana"'],
        "add": ['add 5 to score', 'add "cherry" to fruits'],
        "increase": ['increase score by 1'],
        "give": ['give score 5', 'give back result'],
        "subtract": ['subtract 2 from score'],
        "decrease": ['decrease score by 1'],
        "take": ['take 2 from score'],
        "multiply": ['multiply score by 2'],
        "divide": ['divide score by 2'],
        "pick": [
            'pick a random number from 1 to 10 as number',
            'pick a random item from fruits as fruit',
        ],
        "say": ['say "Hello, world!"', 'say "Your score is {score}"'],
        "print": ['print "Hello, world!"'],
        "show": ['show "Hello, world!"'],
        "display": ['display "Hello, world!"'],
        "ask": ['ask "What is your name?" and remember it as name', 'ask "Age?" as age'],
        "wait": ['wait 2 seconds'],
        "pause": ['pause for 2 seconds'],
        "put": ['put "cherry" in fruits'],
        "remove": ['remove "apple" from fruits'],
        "for": ['for each item in fruits:'],
        "if": ['if score is greater than 10:', 'if name is "Alice":'],
        "otherwise": ['otherwise:', 'otherwise if score is 5:'],
        "else": ['else:', 'else if score is 5:'],
        "repeat": ['repeat 5 times:', 'repeat while score is less than 10:'],
        "while": ['while score is less than 10:'],
        "stop": ['stop loop'],
        "to": ['to greet:', 'to add_numbers with a and b:'],
        "do": ['do greet', 'do greet with "Alice"'],
        "get": ['get data from "https://example.com/api" as data'],
        "start": ['start a web server on port 8080'],
        "when": [
            'when someone visits "/hello/{name}":',
            'when someone says "hi" in chat:',
        ],
        "send": ['send back "Hello!"'],
        "connect": [
            'connect to discord with token "YOUR_TOKEN"',
            'connect to discord with token from environment "DISCORD_TOKEN"',
        ],
        "reply": ['reply with "Hello there!"'],
    }

    if first_word in keyword_hints:
        return keyword_hints[first_word][:limit]

    matches = difflib.get_close_matches(cleaned, CANONICAL_EXAMPLES, n=limit, cutoff=0.35)
    if matches:
        return matches

    return CANONICAL_EXAMPLES[:limit]


class EngError(Exception):
    """Base error for all ENG language errors."""

    def __init__(
        self,
        message: str,
        line_number: Optional[int] = None,
        source_line: Optional[str] = None,
        suggestions: Optional[Sequence[str]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.line_number = line_number
        self.source_line = source_line
        self.suggestions = list(suggestions) if suggestions else []

    def format_friendly(self) -> str:
        """Render a beginner-friendly error message with no Python traceback."""
        parts: list[str] = []
        if self.line_number is not None:
            parts.append(f"Oops! There's a problem on line {self.line_number}:")
        else:
            parts.append("Oops! Something went wrong:")

        if self.source_line is not None:
            parts.append(f"  > {self.source_line.strip()}")

        parts.append(f"  {self.message}")

        if self.suggestions:
            parts.append("  Try something like:")
            for suggestion in self.suggestions:
                parts.append(f"    - {suggestion}")

        return "\n".join(parts)

    def __str__(self) -> str:
        return self.format_friendly()


class EngSyntaxError(EngError):
    """Raised when ENG cannot understand a sentence or block indentation."""


class EngRuntimeError(EngError):
    """Raised when an error occurs while running an ENG program."""
