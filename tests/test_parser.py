"""Tests for the ENG parser, case-insensitivity, synonyms, errors, and AI cache."""

from __future__ import annotations

import json
import textwrap
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from eng.ai_normalizer import AINormalizer
from eng.ast_nodes import (
    ActionCallStmt,
    ActionDefStmt,
    AskStmt,
    AssignStmt,
    IfStmt,
    SayStmt,
    UpdateVarStmt,
    WaitStmt,
)
from eng.errors import EngSyntaxError
from eng.parser import Parser, parse_source


class TestParser(unittest.TestCase):
    def test_case_insensitivity_and_quote_preservation(self) -> None:
        src = textwrap.dedent("""\
            REMEMBER Score IS 0.
            Remember that Name is "AlIcE SmItH".
            say "Hello, {SCORE} and {name}!".
        """)
        prog = parse_source(src, enable_ai=False)
        self.assertEqual(len(prog.statements), 3)
        self.assertIsInstance(prog.statements[0], AssignStmt)
        self.assertEqual(prog.statements[0].name, "score")
        self.assertEqual(prog.statements[1].name, "name")
        self.assertEqual(prog.statements[1].value.template, "AlIcE SmItH")
        self.assertIsInstance(prog.statements[2], SayStmt)
        self.assertEqual(prog.statements[2].value.template, "Hello, {SCORE} and {name}!")

    def test_comments_and_trailing_periods(self) -> None:
        src = textwrap.dedent("""\
            # Hash comment
            NOTE: Note comment
            Remember x is 10. # inline comment
            Say "Has # hash inside quotes."
        """)
        prog = parse_source(src, enable_ai=False)
        self.assertEqual(len(prog.statements), 2)
        self.assertEqual(prog.statements[1].value.template, "Has # hash inside quotes.")

    def test_variable_assignment_synonyms(self) -> None:
        src = textwrap.dedent("""\
            remember a is 1
            remember that b is 2
            set c to 3
            let d be 4
            create e as 5
        """)
        prog = parse_source(src, enable_ai=False)
        self.assertEqual(len(prog.statements), 5)
        names = [s.name for s in prog.statements]
        self.assertEqual(names, ["a", "b", "c", "d", "e"])

    def test_math_and_io_synonyms(self) -> None:
        src = textwrap.dedent("""\
            add 1 to x
            increase x by 2
            give x 3
            subtract 1 from x
            decrease x by 2
            take 3 from x
            multiply x by 4
            divide x by 2
            say "a"
            print "b"
            show "c"
            display "d"
            ask "Name?" and remember it as n1
            ask "Name?" and remember as n2
            ask "Name?" as n3
            wait 1 second
            pause for 2 seconds
        """)
        prog = parse_source(src, enable_ai=False)
        self.assertEqual(len(prog.statements), 17)
        self.assertTrue(all(isinstance(s, UpdateVarStmt) for s in prog.statements[:8]))
        self.assertTrue(all(isinstance(s, SayStmt) for s in prog.statements[8:12]))
        self.assertTrue(all(isinstance(s, AskStmt) for s in prog.statements[12:15]))
        self.assertTrue(all(isinstance(s, WaitStmt) for s in prog.statements[15:17]))

    def test_else_aliases_and_nested_if(self) -> None:
        src = textwrap.dedent("""\
            if x is 1:
                say "one"
            else if x is 2:
                say "two"
            else:
                say "other"
        """)
        prog = parse_source(src, enable_ai=False)
        self.assertEqual(len(prog.statements), 1)
        if_stmt = prog.statements[0]
        self.assertIsInstance(if_stmt, IfStmt)
        self.assertEqual(len(if_stmt.branches), 3)
        self.assertIsNone(if_stmt.branches[2].condition)

    def test_bare_action_call_prescan(self) -> None:
        src = textwrap.dedent("""\
            greet
            to greet:
                say "hi"
        """)
        prog = parse_source(src, enable_ai=False)
        self.assertIsInstance(prog.statements[0], ActionCallStmt)
        self.assertIsInstance(prog.statements[1], ActionDefStmt)

    def test_friendly_syntax_error_with_suggestions(self) -> None:
        with self.assertRaises(EngSyntaxError) as ctx:
            parse_source("remember score\n", enable_ai=False)
        msg = ctx.exception.format_friendly()
        self.assertIn("line 1", msg)
        self.assertIn("Try something like:", msg)
        self.assertIn("remember score is 0", msg)

    def test_unclosed_quote_friendly_error(self) -> None:
        with self.assertRaises(EngSyntaxError) as ctx:
            parse_source('say "hello', enable_ai=False)
        self.assertIn("forgot to close it", ctx.exception.format_friendly())

    def test_missing_indentation_friendly_error(self) -> None:
        with self.assertRaises(EngSyntaxError) as ctx:
            parse_source("if x is 1:\nsay \"hi\"", enable_ai=False)
        self.assertIn("indented", ctx.exception.format_friendly())

    def test_layer2_ai_normalizer_with_cache(self) -> None:
        with TemporaryDirectory() as tmpdir:
            cache_file = Path(tmpdir) / ".eng_cache.json"
            cache_file.write_text(
                json.dumps({"please tell the user hello": 'say "hello"'}),
                encoding="utf-8",
            )
            normalizer = AINormalizer(cache_path=cache_file)
            # Pretend an API key is available so parser consults the normalizer
            normalizer.is_available = lambda: True  # type: ignore[method-assign]

            hints: list[str] = []
            parser = Parser(ai_normalizer=normalizer, enable_ai=True, hint_callback=hints.append)
            prog = parser.parse("please tell the user hello")
            self.assertEqual(len(prog.statements), 1)
            self.assertIsInstance(prog.statements[0], SayStmt)
            self.assertEqual(hints, ['[ENG Hint] Interpreted as: say "hello"'])


if __name__ == "__main__":
    unittest.main()
