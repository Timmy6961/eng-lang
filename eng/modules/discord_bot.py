"""Discord Bot adapter for ENG, wrapping `discord.py` with graceful fallback."""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Any, Callable, Optional

from eng.errors import EngRuntimeError


@dataclass
class _DiscordHandler:
    trigger: str
    match_type: str  # "exact" or "prefix"
    callback: Callable[[dict[str, Any]], Optional[str]]


class EngDiscordBot:
    """Manages ENG Discord bot event hooks and connects via `discord.py`."""

    def __init__(self) -> None:
        self.token: Optional[str] = None
        self.from_env: bool = False
        self._handlers: list[_DiscordHandler] = []

    def configure_token(self, token_or_env: str, from_env: bool = False) -> None:
        self.token = token_or_env
        self.from_env = from_env

    def add_handler(
        self,
        trigger: str,
        match_type: str,
        callback: Callable[[dict[str, Any]], Optional[str]],
    ) -> None:
        self._handlers.append(
            _DiscordHandler(trigger=trigger, match_type=match_type, callback=callback)
        )

    def resolve_token(self) -> str:
        if not self.token:
            raise EngRuntimeError(
                'No Discord bot token was configured. Add a line like: '
                'connect to discord with token from environment "DISCORD_TOKEN"'
            )
        if self.from_env:
            val = os.environ.get(self.token)
            if not val:
                raise EngRuntimeError(
                    f'The environment variable "{self.token}" is not set.\n'
                    f'Set it in your terminal first, e.g.:\n'
                    f'  export {self.token}="your-bot-token-here"'
                )
            return val
        return self.token

    def dispatch_message(self, content: str, author: str) -> list[str]:
        """Match an incoming chat message against registered handlers and return replies."""
        replies: list[str] = []
        content_stripped = content.strip()
        content_lower = content_stripped.lower()

        for h in self._handlers:
            trig_lower = h.trigger.lower()
            matched = False
            if h.match_type == "exact" and content_lower == trig_lower:
                matched = True
            elif h.match_type == "prefix" and content_lower.startswith(trig_lower):
                matched = True

            if matched:
                reply = h.callback({"message": content_stripped, "author": author})
                if reply is not None:
                    replies.append(str(reply))
        return replies

    def run(self, output_fn: Callable[[str], None] = print) -> None:
        """Connect to Discord and listen for messages."""
        try:
            import discord  # type: ignore[import-not-found]
        except ImportError:
            output_fn(
                "To run a Discord bot with ENG, you need the optional `discord.py` library.\n"
                "Install it in one command:\n"
                "  pip install discord.py\n\n"
                "Then set your bot token and run your .eng file again:\n"
                '  export DISCORD_TOKEN="your-bot-token-here"\n'
                "  eng your_bot.eng"
            )
            return

        token = self.resolve_token()

        intents = discord.Intents.default()
        intents.message_content = True
        client = discord.Client(intents=intents)

        @client.event
        async def on_ready() -> None:
            output_fn(f"Discord bot connected as {client.user}!")

        @client.event
        async def on_message(msg: Any) -> None:
            if msg.author == client.user:
                return
            replies = self.dispatch_message(msg.content, str(msg.author.display_name))
            for reply_text in replies:
                await msg.channel.send(reply_text)

        output_fn("Connecting to Discord...")
        client.run(token)
