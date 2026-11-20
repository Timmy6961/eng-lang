"""Tests for the ENG interpreter: execution, math, loops, conditionals, actions, lists, HTTP, Discord."""

from __future__ import annotations

import textwrap
import unittest

from eng.errors import EngRuntimeError
from eng.interpreter import run_source


class TestInterpreter(unittest.TestCase):
    def _run(self, source: str, inputs: list[str] | None = None, fetch_data=None):
        outputs: list[str] = []
        input_iter = iter(inputs or [])
        sleeps: list[float] = []

        interp = run_source(
            textwrap.dedent(source),
            enable_ai=False,
            start_servers=False,
            output_fn=outputs.append,
            input_fn=lambda _prompt: next(input_iter),
            sleep_fn=sleeps.append,
            fetch_fn=(lambda _url: fetch_data) if fetch_data is not None else (lambda _url: {}),
        )
        return outputs, interp, sleeps

    def test_variables_math_and_interpolation(self) -> None:
        src = """
        Remember price is 10.
        Set tax to 2.5.
        Let total be price + tax.
        Create doubled as total * 2.
        Add 5 to price.
        Increase price by 5.
        Give price 2.
        Subtract 2 from price.
        Decrease price by 5.
        Take 5 from price.
        Multiply price by 3.
        Divide price by 2.
        Say "total={total}, doubled={doubled}, price={price}"
        """
        out, _, _ = self._run(src)
        self.assertEqual(out, ["total=12.5, doubled=25, price=15"])

    def test_ask_numeric_and_string_conversion(self) -> None:
        src = """
        ask "Name?" and remember it as name
        ask "Age?" as age
        add 1 to age
        say "{name} will be {age}"
        """
        out, _, _ = self._run(src, inputs=["Maya", "29"])
        self.assertEqual(out, ["Maya will be 30"])

    def test_lists_and_iteration(self) -> None:
        src = """
        remember fruits is a list of "apple", "banana"
        add "cherry" to fruits
        put "mango" in fruits
        remove "banana" from fruits
        for each fruit in fruits:
            say "Fruit: {fruit}"
        pick a random item from fruits as chosen
        """
        out, interp, _ = self._run(src)
        self.assertEqual(out, ["Fruit: apple", "Fruit: cherry", "Fruit: mango"])
        self.assertIn(interp.global_env.get("chosen"), ["apple", "cherry", "mango"])

    def test_nested_conditionals_and_all_comparisons(self) -> None:
        src = """
        remember score is 85
        remember msg is "Hello World"
        if score is greater than 80 and score is at most 100:
            if msg contains "World" and score is not 90:
                say "pass1"
        if score is above 84 and score is below 86:
            say "pass2"
        if score equals 85 and score isn't 0:
            say "pass3"
        if score is less than 50 or score is at least 85:
            say "pass4"
        if score does not equal 10:
            say "pass5"
        """
        out, _, _ = self._run(src)
        self.assertEqual(out, ["pass1", "pass2", "pass3", "pass4", "pass5"])

    def test_repeat_while_and_break(self) -> None:
        src = """
        remember count is 0
        repeat 5 times:
            add 1 to count
            if count is 3:
                stop loop
        say "after repeat: {count}"

        remember n is 0
        repeat while n is less than 10:
            add 2 to n
            if n is 6:
                break
        say "after while: {n}"
        """
        out, _, _ = self._run(src)
        self.assertEqual(out, ["after repeat: 3", "after while: 6"])

    def test_custom_actions_and_return_values(self) -> None:
        src = """
        to greet with person:
            say "Hi, {person}!"

        to multiply_pair with a and b:
            remember product is a * b
            give back product

        do greet with "Sam"
        greet with "Jordan"
        set ans to multiply_pair with 6 and 7
        say "6 * 7 = {ans}"
        """
        out, _, _ = self._run(src)
        self.assertEqual(out, ["Hi, Sam!", "Hi, Jordan!", "6 * 7 = 42"])

    def test_random_number_and_wait(self) -> None:
        src = """
        pick a random number from 1 to 10 as r1
        set r2 to a random number between 5 and 5
        wait 0.5 seconds
        pause for 1 second
        say "r2={r2}"
        """
        out, interp, sleeps = self._run(src)
        self.assertIn(interp.global_env.get("r1"), range(1, 11))
        self.assertEqual(out, ["r2=5"])
        self.assertEqual(sleeps, [0.5, 1.0])

    def test_http_get_and_property_access(self) -> None:
        src = """
        get data from "https://example.com/weather" as weather
        set t to weather's temp
        say "City: {weather.city}, Temp: {t}, Nested: {weather.details.sky}"
        """
        mock_json = {"city": "Seattle", "temp": 68, "details": {"sky": "sunny"}}
        out, _, _ = self._run(src, fetch_data=mock_json)
        self.assertEqual(out, ["City: Seattle, Temp: 68, Nested: sunny"])

    def test_discord_bot_handlers(self) -> None:
        src = """
        connect to discord with token from environment "DISCORD_TOKEN"

        when someone says "ping" in chat:
            reply with "Pong, {author}!"

        when someone sends a message starting with "!echo" in chat:
            reply with "{author} said: {message}"
        """
        _, interp, _ = self._run(src)
        self.assertIsNotNone(interp.discord_bot)
        self.assertEqual(interp.discord_bot.dispatch_message("PING", "Alice"), ["Pong, Alice!"])
        self.assertEqual(
            interp.discord_bot.dispatch_message("!echo hello world", "Bob"),
            ["Bob said: !echo hello world"],
        )

    def test_friendly_runtime_errors(self) -> None:
        with self.assertRaises(EngRuntimeError) as ctx1:
            self._run("say unknown_var")
        self.assertIn("don't know what", ctx1.exception.format_friendly())

        with self.assertRaises(EngRuntimeError) as ctx2:
            self._run("remember x is 10\ndivide x by 0")
        self.assertIn("divide by zero", ctx2.exception.format_friendly())


if __name__ == "__main__":
    unittest.main()
