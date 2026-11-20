"""Layer 2: Optional AI phrasing normalizer with local JSON caching.

If a line does not match ENG's deterministic Layer 1 parser AND an API key
(OPENAI_API_KEY, GEMINI_API_KEY, or ANTHROPIC_API_KEY) is present in the
environment, this module translates that single messy English sentence into
canonical `.eng` syntax via a lightweight standard-library HTTP call and
caches the result in `.eng_cache.json`.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Optional

SYSTEM_PROMPT = """You are a translator for the ENG programming language.
Convert the user's single plain-English instruction into ONE valid canonical ENG statement.
Return ONLY the canonical ENG line (no markdown, no explanation, no backticks).
Preserve exact capitalization inside double quotes. Preserve trailing colon `:` if it starts a block.

Valid canonical ENG forms:
- remember <var> is <value>
- set <var> to <value>
- add <value> to <var>
- subtract <value> from <var>
- multiply <var> by <value>
- divide <var> by <value>
- pick a random number from <min> to <max> as <var>
- say <value>
- ask "<prompt>" and remember it as <var>
- wait <N> seconds
- remember <list> is a list of <item1>, <item2>
- put <item> in <list>
- remove <item> from <list>
- pick a random item from <list> as <var>
- for each <item> in <list>:
- if <condition>:
- otherwise if <condition>:
- otherwise:
- repeat <N> times:
- repeat while <condition>:
- stop loop
- to <action_name>:
- to <action_name> with <param1> and <param2>:
- give back <value>
- do <action_name>
- do <action_name> with <arg1> and <arg2>
- get data from "<url>" as <var>
- start a web server on port <port>
- when someone visits "<route>":
- send back <value>
- connect to discord with token "<token>"
- connect to discord with token from environment "<ENV_VAR>"
- when someone says "<trigger>" in chat:
- when someone sends a message starting with "<prefix>" in chat:
- reply with <value>
"""


class AINormalizer:
    """Translates unrecognized English lines into canonical ENG syntax."""

    def __init__(self, cache_path: Optional[Path] = None, timeout: float = 15.0) -> None:
        self.cache_path = cache_path or Path(".eng_cache.json")
        self.timeout = timeout
        self._cache: dict[str, str] = self._load_cache()

    @staticmethod
    def detect_provider() -> Optional[str]:
        """Return the first configured AI provider name, or None."""
        if os.environ.get("OPENAI_API_KEY"):
            return "openai"
        if os.environ.get("GEMINI_API_KEY"):
            return "gemini"
        if os.environ.get("ANTHROPIC_API_KEY"):
            return "anthropic"
        return None

    def is_available(self) -> bool:
        return self.detect_provider() is not None

    def _load_cache(self) -> dict[str, str]:
        if not self.cache_path.exists():
            return {}
        try:
            data = json.loads(self.cache_path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return {str(k): str(v) for k, v in data.items()}
        except (OSError, json.JSONDecodeError):
            pass
        return {}

    def _save_cache(self) -> None:
        try:
            self.cache_path.write_text(
                json.dumps(self._cache, indent=2, sort_keys=True) + "\n",
                encoding="utf-8",
            )
        except OSError:
            pass

    def normalize(self, line: str) -> Optional[str]:
        """Translate `line` into canonical ENG syntax, using cache when possible."""
        key = line.strip()
        if not key:
            return None

        if key in self._cache:
            return self._cache[key]

        provider = self.detect_provider()
        if not provider:
            return None

        translated: Optional[str] = None
        try:
            if provider == "openai":
                translated = self._call_openai(key)
            elif provider == "gemini":
                translated = self._call_gemini(key)
            elif provider == "anthropic":
                translated = self._call_anthropic(key)
        except Exception:
            return None

        if not translated:
            return None

        cleaned = translated.strip().strip("`").splitlines()[0].strip()
        if not cleaned or cleaned.lower() == key.lower():
            return None

        self._cache[key] = cleaned
        self._save_cache()
        return cleaned

    def _post_json(self, url: str, headers: dict[str, str], payload: dict) -> dict:
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _call_openai(self, line: str) -> Optional[str]:
        api_key = os.environ["OPENAI_API_KEY"]
        model = os.environ.get("ENG_OPENAI_MODEL", "gpt-4o-mini")
        body = self._post_json(
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            payload={
                "model": model,
                "temperature": 0,
                "max_tokens": 120,
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": line},
                ],
            },
        )
        choices = body.get("choices") or []
        if choices:
            return choices[0].get("message", {}).get("content")
        return None

    def _call_gemini(self, line: str) -> Optional[str]:
        api_key = os.environ["GEMINI_API_KEY"]
        model = os.environ.get("ENG_GEMINI_MODEL", "gemini-2.0-flash")
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent?key={api_key}"
        )
        body = self._post_json(
            url,
            headers={"Content-Type": "application/json"},
            payload={
                "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                "contents": [{"parts": [{"text": line}]}],
                "generationConfig": {"temperature": 0, "maxOutputTokens": 120},
            },
        )
        candidates = body.get("candidates") or []
        if candidates:
            parts = candidates[0].get("content", {}).get("parts") or []
            if parts:
                return parts[0].get("text")
        return None

    def _call_anthropic(self, line: str) -> Optional[str]:
        api_key = os.environ["ANTHROPIC_API_KEY"]
        model = os.environ.get("ENG_ANTHROPIC_MODEL", "claude-3-5-haiku-latest")
        body = self._post_json(
            "https://api.anthropic.com/v1/messages",
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "Content-Type": "application/json",
            },
            payload={
                "model": model,
                "max_tokens": 120,
                "temperature": 0,
                "system": SYSTEM_PROMPT,
                "messages": [{"role": "user", "content": line}],
            },
        )
        content = body.get("content") or []
        if content:
            return content[0].get("text")
        return None
