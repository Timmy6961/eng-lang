"""Indentation-aware, case-insensitive, multi-phrasing parser for ENG."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Callable, Optional

from eng.ai_normalizer import AINormalizer
from eng.ast_nodes import (
    ActionCallExpr,
    ActionCallStmt,
    ActionDefStmt,
    AssignStmt,
    BinaryOpExpr,
    BreakStmt,
    ComparisonExpr,
    DiscordConnectStmt,
    DiscordOnMessageStmt,
    Expression,
    ForEachStmt,
    HttpGetStmt,
    IfBranch,
    IfStmt,
    ListLiteralExpr,
    LiteralExpr,
    LogicalExpr,
    Program,
    PropertyAccessExpr,
    RandomItemExpr,
    RandomNumberExpr,
    RepeatTimesStmt,
    ReplyWithStmt,
    ReturnStmt,
    SayStmt,
    SendBackStmt,
    StartWebServerStmt,
    Statement,
    StringExpr,
    UnaryOpExpr,
    UpdateVarStmt,
    VariableExpr,
    WaitStmt,
    WebRouteStmt,
    WhileStmt,
    AskStmt,
    RecordLiteralExpr,
    HelperExpr,
    SetPropertyStmt,
    ListTransformStmt,
    ImportStmt,
    SpeakStmt,
    PlaySoundStmt,
    CanvasCmdStmt,
    StorageSaveStmt,
    StorageLoadStmt,
)
from eng.errors import EngSyntaxError, suggest_phrasings

IDENT = r"[a-z_][a-z0-9_]*"
STR_TOKEN = r"__str(\d+)__"

# Ordered longest-first so compound operators match before shorter ones like "is".
COMPARISON_OPS: list[tuple[str, str]] = [
    ("is equal to", "=="),
    ("does not equal", "!="),
    ("is greater than", ">"),
    ("is more than", ">"),
    ("is less than", "<"),
    ("is at least", ">="),
    ("is at most", "<="),
    ("is above", ">"),
    ("is under", "<"),
    ("is below", "<"),
    ("is not", "!="),
    ("isn't", "!="),
    ("equals", "=="),
    ("contains", "contains"),
    ("includes", "contains"),
    ("is", "=="),
]


@dataclass
class _SourceLine:
    indent: int
    line_num: int
    raw: str
    content: str  # stripped of leading/trailing whitespace and comments


def mask_strings(text: str) -> tuple[str, list[str]]:
    """Replace double-quoted strings with `__strN__` tokens to preserve case and contents."""
    strings: list[str] = []
    out: list[str] = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch == '"':
            j = i + 1
            buf: list[str] = []
            closed = False
            while j < n:
                c = text[j]
                if c == "\\" and j + 1 < n:
                    nxt = text[j + 1]
                    if nxt == '"':
                        buf.append('"')
                    elif nxt == "n":
                        buf.append("\n")
                    elif nxt == "t":
                        buf.append("\t")
                    elif nxt == "\\":
                        buf.append("\\")
                    else:
                        buf.append("\\" + nxt)
                    j += 2
                    continue
                if c == '"':
                    closed = True
                    j += 1
                    break
                buf.append(c)
                j += 1
            if not closed:
                raise EngSyntaxError(
                    'It looks like you started a text quote (") and forgot to close it with another ".',
                    source_line=text,
                    suggestions=['say "Hello, world!"'],
                )
            idx = len(strings)
            strings.append("".join(buf))
            out.append(f"__str{idx}__")
            i = j
        else:
            out.append(ch)
            i += 1
    return "".join(out), strings


def strip_inline_comment(line: str) -> str:
    """Remove `# ...` comments outside of double-quoted strings."""
    in_quotes = False
    i = 0
    while i < len(line):
        ch = line[i]
        if ch == "\\" and in_quotes and i + 1 < len(line):
            i += 2
            continue
        if ch == '"':
            in_quotes = not in_quotes
        elif ch == "#" and not in_quotes:
            return line[:i]
        i += 1
    return line


def strip_trailing_period(masked_lower: str) -> str:
    """Strip an optional trailing period `.` (outside quotes)."""
    stripped = masked_lower.rstrip()
    if stripped.endswith(".") and not stripped.endswith(".."):
        return stripped[:-1].rstrip()
    return stripped


def split_top_level(text: str, separator_pattern: str) -> list[str]:
    """Split `text` by regex `separator_pattern` only at parenthesis depth 0."""
    parts: list[str] = []
    depth = 0
    last = 0
    i = 0
    regex = re.compile(separator_pattern)
    while i < len(text):
        ch = text[i]
        if ch == "(":
            depth += 1
            i += 1
        elif ch == ")":
            depth = max(0, depth - 1)
            i += 1
        elif depth == 0:
            m = regex.match(text, i)
            if m:
                parts.append(text[last:i].strip())
                i = m.end()
                last = i
                continue
            i += 1
        else:
            i += 1
    parts.append(text[last:].strip())
    return parts


def find_top_level_op(text: str, ops: set[str], right_to_left: bool = True) -> Optional[tuple[int, str]]:
    """Find a binary operator at paren depth 0, respecting unary minus."""
    depth = 0
    positions: list[tuple[int, str]] = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth = max(0, depth - 1)
        elif depth == 0 and ch in ops:
            # Skip unary minus or plus at start or after another operator / '('
            if ch in {"-", "+"}:
                prev = text[:i].rstrip()
                if not prev or prev[-1] in {"(", "+", "-", "*", "/", "%"}:
                    i += 1
                    continue
            positions.append((i, ch))
        i += 1
    if not positions:
        return None
    return positions[-1] if right_to_left else positions[0]


class Parser:
    """Parses ENG source code into a Program AST."""

    def __init__(
        self,
        ai_normalizer: Optional[AINormalizer] = None,
        enable_ai: bool = True,
        hint_callback: Optional[Callable[[str], None]] = None,
    ) -> None:
        self.ai_normalizer = ai_normalizer if ai_normalizer is not None else (AINormalizer() if enable_ai else None)
        self.enable_ai = enable_ai
        self.hint_callback = hint_callback or print
        self._known_actions: set[str] = set()

    def parse(self, source: str, extra_actions: Optional[set[str]] = None) -> Program:
        lines = self._preprocess(source)
        self._known_actions = self._prescan_actions(lines) | (extra_actions or set())
        stmts, next_idx = self._parse_block(lines, 0, expected_indent=0)
        if next_idx < len(lines):
            extra = lines[next_idx]
            raise EngSyntaxError(
                "Unexpected indentation here. Make sure your lines line up cleanly.",
                line_number=extra.line_num,
                source_line=extra.raw,
            )
        return Program(line=1, raw=source, statements=stmts)

    def _preprocess(self, source: str) -> list[_SourceLine]:
        result: list[_SourceLine] = []
        for idx, raw_line in enumerate(source.splitlines(), start=1):
            expanded = raw_line.replace("\t", "    ")
            without_comment = strip_inline_comment(expanded)
            stripped = without_comment.strip()
            if not stripped:
                continue
            if stripped.lower().startswith("note:"):
                continue
            indent = len(without_comment) - len(without_comment.lstrip(" "))
            result.append(_SourceLine(indent=indent, line_num=idx, raw=raw_line, content=stripped))
        return result

    def _prescan_actions(self, lines: list[_SourceLine]) -> set[str]:
        actions: set[str] = set()
        for ln in lines:
            low = ln.content.lower().strip()
            m = re.match(r"^to\s+([a-z_][a-z0-9_]*)(?:\s+with\s+.+)?\s*:$", low)
            if m:
                actions.add(m.group(1))
        return actions

    def _parse_block(
        self, lines: list[_SourceLine], start: int, expected_indent: int
    ) -> tuple[list[Statement], int]:
        statements: list[Statement] = []
        i = start
        n = len(lines)

        while i < n:
            ln = lines[i]
            if ln.indent < expected_indent:
                break
            if ln.indent > expected_indent:
                raise EngSyntaxError(
                    f"This line is indented too far (expected {expected_indent} spaces, got {ln.indent}).",
                    line_number=ln.line_num,
                    source_line=ln.raw,
                )

            stmt, i = self._parse_statement_at(lines, i, expected_indent)
            statements.append(stmt)

        return statements, i

    def _parse_child_block(
        self, lines: list[_SourceLine], header_idx: int, parent_indent: int
    ) -> tuple[list[Statement], int]:
        header = lines[header_idx]
        next_idx = header_idx + 1
        if next_idx >= len(lines) or lines[next_idx].indent <= parent_indent:
            raise EngSyntaxError(
                "This line ends with ':', so the next line needs to be indented (use 4 spaces).",
                line_number=header.line_num,
                source_line=header.raw,
            )
        child_indent = lines[next_idx].indent
        return self._parse_block(lines, next_idx, expected_indent=child_indent)

    def _parse_statement_at(
        self, lines: list[_SourceLine], idx: int, indent: int
    ) -> tuple[Statement, int]:
        ln = lines[idx]
        masked, strings = self._mask_line(ln)
        low = masked.lower().strip()

        # Check block headers first (lines ending with ':')
        if low.endswith(":"):
            return self._parse_block_header(lines, idx, indent, low, strings, allow_ai=True)

        # Single-line statement
        stmt = self._parse_simple_statement(low, strings, ln.line_num, ln.raw, allow_ai=True)
        return stmt, idx + 1

    def _mask_line(self, ln: _SourceLine) -> tuple[str, list[str]]:
        try:
            return mask_strings(ln.content)
        except EngSyntaxError as exc:
            exc.line_number = ln.line_num
            exc.source_line = ln.raw
            raise

    def _parse_block_header(
        self,
        lines: list[_SourceLine],
        idx: int,
        indent: int,
        low: str,
        strings: list[str],
        allow_ai: bool,
    ) -> tuple[Statement, int]:
        ln = lines[idx]
        header_body = low[:-1].strip()

        # 1. IF / OTHERWISE IF / OTHERWISE
        m = re.match(r"^if\s+(.+)$", header_body)
        if m:
            cond = self._parse_condition(m.group(1), strings, ln.line_num, ln.raw)
            body, next_idx = self._parse_child_block(lines, idx, indent)
            branches = [IfBranch(condition=cond, body=body, line=ln.line_num)]

            while next_idx < len(lines) and lines[next_idx].indent == indent:
                nxt = lines[next_idx]
                nxt_masked, nxt_strings = self._mask_line(nxt)
                nxt_low = nxt_masked.lower().strip()
                if not nxt_low.endswith(":"):
                    break
                nxt_header = nxt_low[:-1].strip()

                m_elif = re.match(r"^(?:otherwise\s+if|else\s+if)\s+(.+)$", nxt_header)
                if m_elif:
                    elif_cond = self._parse_condition(m_elif.group(1), nxt_strings, nxt.line_num, nxt.raw)
                    elif_body, next_idx = self._parse_child_block(lines, next_idx, indent)
                    branches.append(IfBranch(condition=elif_cond, body=elif_body, line=nxt.line_num))
                    continue

                if nxt_header in {"otherwise", "else"}:
                    else_body, next_idx = self._parse_child_block(lines, next_idx, indent)
                    branches.append(IfBranch(condition=None, body=else_body, line=nxt.line_num))
                    break

                break

            return IfStmt(line=ln.line_num, raw=ln.raw, branches=branches), next_idx

        if re.match(r"^(?:otherwise(?:\s+if\s+.+)?|else(?:\s+if\s+.+)?)$", header_body):
            raise EngSyntaxError(
                'Found "otherwise" / "else" without a matching "if" right before it.',
                line_number=ln.line_num,
                source_line=ln.raw,
                suggestions=['if score is greater than 10:', 'otherwise:'],
            )

        # 2. REPEAT N TIMES
        m = re.match(r"^repeat\s+(.+?)\s+times?$", header_body)
        if m:
            count_expr = self._parse_expr(m.group(1), strings, ln.line_num, ln.raw)
            body, next_idx = self._parse_child_block(lines, idx, indent)
            return RepeatTimesStmt(line=ln.line_num, raw=ln.raw, count=count_expr, body=body), next_idx

        # 3. REPEAT WHILE / WHILE
        m = re.match(r"^(?:repeat\s+while|while)\s+(.+)$", header_body)
        if m:
            cond = self._parse_condition(m.group(1), strings, ln.line_num, ln.raw)
            body, next_idx = self._parse_child_block(lines, idx, indent)
            return WhileStmt(line=ln.line_num, raw=ln.raw, condition=cond, body=body), next_idx

        # 4. FOR EACH <item> IN <list>
        m = re.match(rf"^for\s+each\s+({IDENT})\s+in\s+(.+)$", header_body)
        if m:
            item_var = m.group(1)
            coll = self._parse_expr(m.group(2), strings, ln.line_num, ln.raw)
            body, next_idx = self._parse_child_block(lines, idx, indent)
            return ForEachStmt(line=ln.line_num, raw=ln.raw, item_var=item_var, collection=coll, body=body), next_idx

        # 5. CUSTOM ACTION: to <name> [with <params>]
        m = re.match(rf"^to\s+({IDENT})(?:\s+with\s+(.+))?$", header_body)
        if m:
            action_name = m.group(1)
            params_raw = m.group(2)
            params: list[str] = []
            if params_raw:
                raw_parts = split_top_level(params_raw, r"(?:,\s*and\s+|,\s*|\s+and\s+)")
                for p in raw_parts:
                    p = p.strip()
                    if not re.fullmatch(IDENT, p):
                        raise EngSyntaxError(
                            f'"{p}" is not a valid parameter name. Use simple words like "name" or "total_price".',
                            line_number=ln.line_num,
                            source_line=ln.raw,
                            suggestions=["to greet with name:", "to add with first and second:"],
                        )
                    params.append(p)
            self._known_actions.add(action_name)
            body, next_idx = self._parse_child_block(lines, idx, indent)
            return ActionDefStmt(line=ln.line_num, raw=ln.raw, name=action_name, params=params, body=body), next_idx

        # 6. WEB ROUTE: when someone visits "<route>":
        m = re.match(rf"^when\s+someone\s+visits\s+{STR_TOKEN}$", header_body)
        if m:
            route = strings[int(m.group(1))]
            body, next_idx = self._parse_child_block(lines, idx, indent)
            return WebRouteStmt(line=ln.line_num, raw=ln.raw, route=route, body=body), next_idx

        # 7. DISCORD: when someone says "<trigger>" in chat:
        m = re.match(rf"^when\s+someone\s+says\s+{STR_TOKEN}\s+in\s+chat$", header_body)
        if m:
            trigger = strings[int(m.group(1))]
            body, next_idx = self._parse_child_block(lines, idx, indent)
            return (
                DiscordOnMessageStmt(
                    line=ln.line_num, raw=ln.raw, trigger=trigger, match_type="exact", body=body
                ),
                next_idx,
            )

        # 8. DISCORD: when someone sends a message starting with "<prefix>" in chat:
        m = re.match(
            rf"^when\s+someone\s+sends\s+a\s+message\s+starting\s+with\s+{STR_TOKEN}\s+in\s+chat$",
            header_body,
        )
        if m:
            prefix = strings[int(m.group(1))]
            body, next_idx = self._parse_child_block(lines, idx, indent)
            return (
                DiscordOnMessageStmt(
                    line=ln.line_num, raw=ln.raw, trigger=prefix, match_type="prefix", body=body
                ),
                next_idx,
            )

        # Layer 2 AI fallback for unrecognized block header
        if allow_ai and self.enable_ai and self.ai_normalizer and self.ai_normalizer.is_available():
            normalized = self.ai_normalizer.normalize(ln.content)
            if normalized:
                self.hint_callback(f"[ENG Hint] Interpreted as: {normalized}")
                norm_masked, norm_strings = mask_strings(normalized)
                norm_low = norm_masked.lower().strip()
                if norm_low.endswith(":"):
                    return self._parse_block_header(lines, idx, indent, norm_low, norm_strings, allow_ai=False)

        raise EngSyntaxError(
            "I didn't understand this block header.",
            line_number=ln.line_num,
            source_line=ln.raw,
            suggestions=suggest_phrasings(ln.content),
        )

    def _parse_simple_statement(
        self,
        low: str,
        strings: list[str],
        line_num: int,
        raw: str,
        allow_ai: bool,
    ) -> Statement:
        text = strip_trailing_period(low)

        # --- Stop loop / break ---
        if text in {"stop loop", "stop the loop", "break"}:
            return BreakStmt(line=line_num, raw=raw)

        # --- Return / give back ---
        m = re.match(r"^(?:give\s+back|return)(?:\s+(.+))?$", text)
        if m:
            val_raw = m.group(1)
            val_expr = self._parse_expr(val_raw, strings, line_num, raw) if val_raw else None
            return ReturnStmt(line=line_num, raw=raw, value=val_expr)

        # --- Multi-file import ---
        m = re.match(r"^(?:use(?:\s+actions\s+from)?|import)\s+(.+)$", text)
        if m:
            return ImportStmt(line=line_num, raw=raw, path=self._parse_expr(m.group(1), strings, line_num, raw))

        # --- Output: say / print / show / display ---
        m = re.match(r"^(?:say|print|show|display)\s+(.+)$", text)
        if m:
            expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return SayStmt(line=line_num, raw=raw, value=expr)

        # --- Speech & Sound ---
        m = re.match(r"^speak\s+(.+)$", text)
        if m:
            return SpeakStmt(line=line_num, raw=raw, value=self._parse_expr(m.group(1), strings, line_num, raw))

        m = re.match(r"^play\s+(?:(?:a|an|the)\s+)?(.+?)\s+sound$", text)
        if m:
            return PlaySoundStmt(line=line_num, raw=raw, sound=self._parse_expr(m.group(1), strings, line_num, raw))

        m = re.match(r"^play\s+sound\s+(.+)$", text)
        if m:
            return PlaySoundStmt(line=line_num, raw=raw, sound=self._parse_expr(m.group(1), strings, line_num, raw))

        # --- Canvas Drawing ---
        if text in {"clear the screen", "clear screen", "clear canvas"}:
            return CanvasCmdStmt(line=line_num, raw=raw, cmd="clear", args={})

        m = re.match(r"^set\s+(?:the\s+)?background\s+to\s+(.+)$", text)
        if m:
            return CanvasCmdStmt(
                line=line_num,
                raw=raw,
                cmd="background",
                args={"color": self._parse_expr(m.group(1), strings, line_num, raw)},
            )

        m = re.match(r"^draw\s+(?:a|an)\s+(.+?)\s+circle\s+at\s+(.+?),\s*(.+?)\s+with\s+(?:size|radius)\s+(.+)$", text)
        if m:
            return CanvasCmdStmt(
                line=line_num,
                raw=raw,
                cmd="circle",
                args={
                    "color": self._parse_expr(m.group(1), strings, line_num, raw),
                    "x": self._parse_expr(m.group(2), strings, line_num, raw),
                    "y": self._parse_expr(m.group(3), strings, line_num, raw),
                    "size": self._parse_expr(m.group(4), strings, line_num, raw),
                },
            )

        m = re.match(r"^draw\s+(?:a|an)\s+(.+?)\s+(?:rectangle|rect|box)\s+at\s+(.+?),\s*(.+?)\s+with\s+width\s+(.+?)\s+and\s+height\s+(.+)$", text)
        if m:
            return CanvasCmdStmt(
                line=line_num,
                raw=raw,
                cmd="rect",
                args={
                    "color": self._parse_expr(m.group(1), strings, line_num, raw),
                    "x": self._parse_expr(m.group(2), strings, line_num, raw),
                    "y": self._parse_expr(m.group(3), strings, line_num, raw),
                    "width": self._parse_expr(m.group(4), strings, line_num, raw),
                    "height": self._parse_expr(m.group(5), strings, line_num, raw),
                },
            )

        m = re.match(r"^draw\s+(?:a|an)\s+(.+?)\s+line\s+from\s+(.+?),\s*(.+?)\s+to\s+(.+?),\s*(.+)$", text)
        if m:
            return CanvasCmdStmt(
                line=line_num,
                raw=raw,
                cmd="line",
                args={
                    "color": self._parse_expr(m.group(1), strings, line_num, raw),
                    "x1": self._parse_expr(m.group(2), strings, line_num, raw),
                    "y1": self._parse_expr(m.group(3), strings, line_num, raw),
                    "x2": self._parse_expr(m.group(4), strings, line_num, raw),
                    "y2": self._parse_expr(m.group(5), strings, line_num, raw),
                },
            )

        m = re.match(r"^draw\s+text\s+(.+?)\s+at\s+(.+?),\s*(.+?)(?:\s+in\s+(.+))?$", text)
        if m:
            return CanvasCmdStmt(
                line=line_num,
                raw=raw,
                cmd="text",
                args={
                    "text": self._parse_expr(m.group(1), strings, line_num, raw),
                    "x": self._parse_expr(m.group(2), strings, line_num, raw),
                    "y": self._parse_expr(m.group(3), strings, line_num, raw),
                    "color": self._parse_expr(m.group(4), strings, line_num, raw) if m.group(4) else LiteralExpr(value="#ffffff"),
                },
            )

        # --- Persistent Storage ---
        m = re.match(rf"^save\s+({IDENT})\s+(?:to|in)\s+storage$", text)
        if m:
            return StorageSaveStmt(line=line_num, raw=raw, key=m.group(1), value=VariableExpr(line=line_num, raw=raw, name=m.group(1)))

        m = re.match(rf"^load\s+({IDENT})\s+from\s+storage$", text)
        if m:
            return StorageLoadStmt(line=line_num, raw=raw, key=m.group(1), target=m.group(1))

        # --- List Transforms ---
        m = re.match(rf"^sort\s+({IDENT})$", text)
        if m:
            return ListTransformStmt(line=line_num, raw=raw, op="sort", target=m.group(1))

        m = re.match(rf"^reverse\s+({IDENT})$", text)
        if m:
            return ListTransformStmt(line=line_num, raw=raw, op="reverse", target=m.group(1))

        # --- Input: ask "<prompt>" and remember [it] as <var> / ask "<prompt>" as <var> ---
        m = re.match(rf"^ask\s+(.+?)\s+(?:and\s+remember(?:\s+it)?\s+as|as)\s+({IDENT})$", text)
        if m:
            prompt_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return AskStmt(line=line_num, raw=raw, prompt=prompt_expr, target=m.group(2))

        # --- Wait / pause ---
        m = re.match(r"^(?:wait|pause\s+for)\s+(.+?)\s+seconds?$", text)
        if m:
            secs_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return WaitStmt(line=line_num, raw=raw, seconds=secs_expr)

        # --- Random number assignment ---
        m = re.match(
            rf"^pick\s+a\s+random\s+number\s+(?:from|between)\s+(.+?)\s+(?:to|and)\s+(.+?)\s+as\s+({IDENT})$",
            text,
        )
        if m:
            low_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            high_expr = self._parse_expr(m.group(2), strings, line_num, raw)
            return AssignStmt(
                line=line_num,
                raw=raw,
                name=m.group(3),
                value=RandomNumberExpr(line=line_num, raw=raw, low=low_expr, high=high_expr),
            )

        # --- Random list item assignment ---
        m = re.match(rf"^pick\s+a\s+random\s+item\s+from\s+(.+?)\s+as\s+({IDENT})$", text)
        if m:
            coll_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return AssignStmt(
                line=line_num,
                raw=raw,
                name=m.group(2),
                value=RandomItemExpr(line=line_num, raw=raw, collection=coll_expr),
            )

        # --- Record Property Assignment ---
        m = re.match(rf"^set\s+({IDENT})(?:'s\s+|\.)({IDENT})\s+to\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(3), strings, line_num, raw)
            return SetPropertyStmt(line=line_num, raw=raw, target=m.group(1), attr=m.group(2), value=val)

        # --- Variables & Memory ---
        # remember [that] <var> is <value>
        m = re.match(rf"^remember\s+(?:that\s+)?({IDENT})\s+is\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return AssignStmt(line=line_num, raw=raw, name=m.group(1), value=val)

        # set <var> to <value>
        m = re.match(rf"^set\s+({IDENT})\s+to\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return AssignStmt(line=line_num, raw=raw, name=m.group(1), value=val)

        # let <var> be <value>
        m = re.match(rf"^let\s+({IDENT})\s+be\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return AssignStmt(line=line_num, raw=raw, name=m.group(1), value=val)

        # create <var> as <value>
        m = re.match(rf"^create\s+({IDENT})\s+as\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return AssignStmt(line=line_num, raw=raw, name=m.group(1), value=val)

        # --- Math & List Updates ---
        # add <value> to <var> (works for both numbers and lists)
        m = re.match(rf"^add\s+(.+?)\s+to\s+({IDENT})$", text)
        if m:
            val = self._parse_expr(m.group(1), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="add", target=m.group(2), value=val)

        # increase <var> by <value>
        m = re.match(rf"^increase\s+({IDENT})\s+by\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="add", target=m.group(1), value=val)

        # give <var> <value>
        m = re.match(rf"^give\s+({IDENT})\s+(.+)$", text)
        if m and m.group(1) != "back":
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="add", target=m.group(1), value=val)

        # subtract <value> from <var> / take <value> from <var>
        m = re.match(rf"^(?:subtract|take)\s+(.+?)\s+from\s+({IDENT})$", text)
        if m:
            val = self._parse_expr(m.group(1), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="subtract", target=m.group(2), value=val)

        # decrease <var> by <value>
        m = re.match(rf"^decrease\s+({IDENT})\s+by\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="subtract", target=m.group(1), value=val)

        # multiply <var> by <value>
        m = re.match(rf"^multiply\s+({IDENT})\s+by\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="multiply", target=m.group(1), value=val)

        # divide <var> by <value>
        m = re.match(rf"^divide\s+({IDENT})\s+by\s+(.+)$", text)
        if m:
            val = self._parse_expr(m.group(2), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="divide", target=m.group(1), value=val)

        # put <item> in[to] <list>
        m = re.match(rf"^put\s+(.+?)\s+(?:in|into)\s+({IDENT})$", text)
        if m:
            val = self._parse_expr(m.group(1), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="put", target=m.group(2), value=val)

        # remove <item> from <list>
        m = re.match(rf"^remove\s+(.+?)\s+from\s+({IDENT})$", text)
        if m:
            val = self._parse_expr(m.group(1), strings, line_num, raw)
            return UpdateVarStmt(line=line_num, raw=raw, op="remove", target=m.group(2), value=val)

        # --- Power Modules ---
        # get data from "<url>" as <var>
        m = re.match(rf"^get\s+data\s+from\s+(.+?)\s+as\s+({IDENT})$", text)
        if m:
            url_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return HttpGetStmt(line=line_num, raw=raw, url=url_expr, target=m.group(2))

        # start a web server on port <port>
        m = re.match(r"^start\s+(?:a\s+)?web\s+server\s+on\s+port\s+(.+)$", text)
        if m:
            port_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return StartWebServerStmt(line=line_num, raw=raw, port=port_expr)

        # send back <value>
        m = re.match(r"^send\s+back\s+(.+)$", text)
        if m:
            val_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return SendBackStmt(line=line_num, raw=raw, value=val_expr)

        # connect to discord with token from environment "<ENV_VAR>"
        m = re.match(r"^connect\s+to\s+discord\s+with\s+token\s+from\s+environment\s+(.+)$", text)
        if m:
            env_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return DiscordConnectStmt(line=line_num, raw=raw, token=env_expr, from_env=True)

        # connect to discord with token "<token>"
        m = re.match(r"^connect\s+to\s+discord\s+with\s+token\s+(.+)$", text)
        if m:
            tok_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return DiscordConnectStmt(line=line_num, raw=raw, token=tok_expr, from_env=False)

        # reply with <value>
        m = re.match(r"^reply\s+with\s+(.+)$", text)
        if m:
            val_expr = self._parse_expr(m.group(1), strings, line_num, raw)
            return ReplyWithStmt(line=line_num, raw=raw, value=val_expr)

        # --- Action calls ---
        # do <action> [with <args>]
        m = re.match(rf"^do\s+({IDENT})(?:\s+with\s+(.+))?$", text)
        if m:
            name = m.group(1)
            args = self._parse_arg_list(m.group(2), strings, line_num, raw) if m.group(2) else []
            return ActionCallStmt(line=line_num, raw=raw, name=name, args=args)

        # Bare <action> [with <args>] if defined in this program
        m = re.match(rf"^({IDENT})(?:\s+with\s+(.+))?$", text)
        if m and m.group(1) in self._known_actions:
            name = m.group(1)
            args = self._parse_arg_list(m.group(2), strings, line_num, raw) if m.group(2) else []
            return ActionCallStmt(line=line_num, raw=raw, name=name, args=args)

        # --- Layer 2 AI Fallback ---
        if allow_ai and self.enable_ai and self.ai_normalizer and self.ai_normalizer.is_available():
            normalized = self.ai_normalizer.normalize(raw.strip())
            if normalized:
                self.hint_callback(f"[ENG Hint] Interpreted as: {normalized}")
                norm_masked, norm_strings = mask_strings(normalized)
                norm_low = norm_masked.lower().strip()
                if not norm_low.endswith(":"):
                    return self._parse_simple_statement(
                        norm_low, norm_strings, line_num, raw, allow_ai=False
                    )

        raise EngSyntaxError(
            "I didn't recognize this instruction.",
            line_number=line_num,
            source_line=raw,
            suggestions=suggest_phrasings(raw),
        )

    # -----------------------------------------------------------------------
    # Condition & Expression Parsing
    # -----------------------------------------------------------------------

    def _parse_arg_list(
        self, args_text: str, strings: list[str], line_num: int, raw: str
    ) -> list[Expression]:
        parts = split_top_level(args_text, r"(?:,\s*and\s+|,\s*|\s+and\s+)")
        return [self._parse_expr(p, strings, line_num, raw) for p in parts if p]

    def _parse_condition(
        self, text: str, strings: list[str], line_num: int, raw: str
    ) -> Expression:
        text = text.strip()
        if not text:
            raise EngSyntaxError(
                "Missing condition after 'if' or 'while'.",
                line_number=line_num,
                source_line=raw,
                suggestions=["if score is greater than 10:"],
            )

        # Strip wrapping parentheses if the whole condition is enclosed
        if self._is_wrapped_in_parens(text):
            return self._parse_condition(text[1:-1], strings, line_num, raw)

        # Logical OR (lowest precedence)
        or_parts = split_top_level(text, r"\s+or\s+")
        if len(or_parts) > 1:
            node = self._parse_condition(or_parts[0], strings, line_num, raw)
            for part in or_parts[1:]:
                right = self._parse_condition(part, strings, line_num, raw)
                node = LogicalExpr(line=line_num, raw=raw, op="or", left=node, right=right)
            return node

        # Logical AND
        and_parts = split_top_level(text, r"\s+and\s+")
        if len(and_parts) > 1:
            node = self._parse_condition(and_parts[0], strings, line_num, raw)
            for part in and_parts[1:]:
                right = self._parse_condition(part, strings, line_num, raw)
                node = LogicalExpr(line=line_num, raw=raw, op="and", left=node, right=right)
            return node

        # Logical NOT
        if re.match(r"^not\s+", text):
            operand = self._parse_condition(text[4:], strings, line_num, raw)
            return UnaryOpExpr(line=line_num, raw=raw, op="not", operand=operand)

        # Comparison operators (longest first)
        for phrase, op in COMPARISON_OPS:
            parts = split_top_level(text, rf"\s+{re.escape(phrase)}\s+")
            if len(parts) == 2 and parts[0] and parts[1]:
                left = self._parse_expr(parts[0], strings, line_num, raw)
                right = self._parse_expr(parts[1], strings, line_num, raw)
                return ComparisonExpr(line=line_num, raw=raw, op=op, left=left, right=right)

        # Fallback: truthy value expression (e.g. `if is_ready:`)
        return self._parse_expr(text, strings, line_num, raw)

    def _parse_expr(
        self, text: str, strings: list[str], line_num: int, raw: str
    ) -> Expression:
        text = text.strip()
        if not text:
            raise EngSyntaxError(
                "Expected a value here (like a number, text in quotes, or variable name).",
                line_number=line_num,
                source_line=raw,
            )

        if self._is_wrapped_in_parens(text):
            return self._parse_expr(text[1:-1], strings, line_num, raw)

        # Empty record / empty list
        if text in {"an empty record", "empty record", "a record"}:
            return RecordLiteralExpr(line=line_num, raw=raw, entries=[])
        if text in {"an empty list", "empty list", "a list"}:
            return ListLiteralExpr(line=line_num, raw=raw, items=[])

        # Record literal: a record with name "Alex", health 100
        m = re.match(r"^a\s+record\s+with\s+(.+)$", text)
        if m:
            raw_pairs = split_top_level(m.group(1), r",\s*(?:and\s+)?")
            entries: list[tuple[str, Expression]] = []
            for pair in raw_pairs:
                if not pair:
                    continue
                pm = re.match(rf"^({IDENT})(?:\s+is|\s*:)\s+(.+)$", pair) or re.match(rf"^({IDENT})\s+(.+)$", pair)
                if not pm:
                    raise EngSyntaxError(
                        f'Could not understand record field "{pair}". Try: a record with name "Alex", health 100',
                        line_number=line_num,
                        source_line=raw,
                    )
                entries.append((pm.group(1), self._parse_expr(pm.group(2), strings, line_num, raw)))
            return RecordLiteralExpr(line=line_num, raw=raw, entries=entries)

        # List literal: a list of <item1>, <item2>, ...
        m = re.match(r"^a\s+list\s+of\s+(.+)$", text)
        if m:
            raw_items = split_top_level(m.group(1), r",\s*(?:and\s+)?")
            items = [self._parse_expr(item, strings, line_num, raw) for item in raw_items if item]
            return ListLiteralExpr(line=line_num, raw=raw, items=items)

        # Text & List Helpers
        m = re.match(r"^(?:the\s+)?(?:length\s+of|how\s+many\s+items\s+(?:are\s+)?in)\s+(.+)$", text)
        if m:
            return HelperExpr(line=line_num, raw=raw, fn="length", target=self._parse_expr(m.group(1), strings, line_num, raw))
        m = re.match(r"^(?:the\s+)?first\s+item\s+(?:of|in)\s+(.+)$", text)
        if m:
            return HelperExpr(line=line_num, raw=raw, fn="first", target=self._parse_expr(m.group(1), strings, line_num, raw))
        m = re.match(r"^(?:the\s+)?last\s+item\s+(?:of|in)\s+(.+)$", text)
        if m:
            return HelperExpr(line=line_num, raw=raw, fn="last", target=self._parse_expr(m.group(1), strings, line_num, raw))
        m = re.match(r"^(?:the\s+)?uppercase\s+of\s+(.+)$", text)
        if m:
            return HelperExpr(line=line_num, raw=raw, fn="upper", target=self._parse_expr(m.group(1), strings, line_num, raw))
        m = re.match(r"^(?:the\s+)?lowercase\s+of\s+(.+)$", text)
        if m:
            return HelperExpr(line=line_num, raw=raw, fn="lower", target=self._parse_expr(m.group(1), strings, line_num, raw))

        # Random number expression: a random number between <min> and <max> / from <min> to <max>
        m = re.match(r"^(?:a\s+)?random\s+number\s+(?:between|from)\s+(.+?)\s+(?:and|to)\s+(.+)$", text)
        if m:
            low_e = self._parse_expr(m.group(1), strings, line_num, raw)
            high_e = self._parse_expr(m.group(2), strings, line_num, raw)
            return RandomNumberExpr(line=line_num, raw=raw, low=low_e, high=high_e)

        # Random item expression: a random item from <list>
        m = re.match(r"^(?:a\s+)?random\s+item\s+from\s+(.+)$", text)
        if m:
            coll_e = self._parse_expr(m.group(1), strings, line_num, raw)
            return RandomItemExpr(line=line_num, raw=raw, collection=coll_e)

        # Explicit action call expression: do <name> [with <args>]
        m = re.match(rf"^do\s+({IDENT})(?:\s+with\s+(.+))?$", text)
        if m:
            args = self._parse_arg_list(m.group(2), strings, line_num, raw) if m.group(2) else []
            return ActionCallExpr(line=line_num, raw=raw, name=m.group(1), args=args)

        # Action call expression without "do": <name> with <args> (or known 0-arg action)
        m = re.match(rf"^({IDENT})\s+with\s+(.+)$", text)
        if m:
            args = self._parse_arg_list(m.group(2), strings, line_num, raw)
            return ActionCallExpr(line=line_num, raw=raw, name=m.group(1), args=args)

        # Binary arithmetic: + and - (lowest precedence)
        op_match = find_top_level_op(text, {"+", "-"}, right_to_left=True)
        if op_match:
            pos, op = op_match
            left = self._parse_expr(text[:pos], strings, line_num, raw)
            right = self._parse_expr(text[pos + 1 :], strings, line_num, raw)
            return BinaryOpExpr(line=line_num, raw=raw, op=op, left=left, right=right)

        # Binary arithmetic: *, /, %
        op_match = find_top_level_op(text, {"*", "/", "%"}, right_to_left=True)
        if op_match:
            pos, op = op_match
            left = self._parse_expr(text[:pos], strings, line_num, raw)
            right = self._parse_expr(text[pos + 1 :], strings, line_num, raw)
            return BinaryOpExpr(line=line_num, raw=raw, op=op, left=left, right=right)

        # Unary minus
        if text.startswith("-"):
            operand = self._parse_expr(text[1:], strings, line_num, raw)
            if isinstance(operand, LiteralExpr) and isinstance(operand.value, (int, float)):
                return LiteralExpr(line=line_num, raw=raw, value=-operand.value)
            return UnaryOpExpr(line=line_num, raw=raw, op="-", operand=operand)

        # String literal token
        m = re.fullmatch(STR_TOKEN, text)
        if m:
            return StringExpr(line=line_num, raw=raw, template=strings[int(m.group(1))])

        # Booleans
        if text in {"true", "yes"}:
            return LiteralExpr(line=line_num, raw=raw, value=True)
        if text in {"false", "no"}:
            return LiteralExpr(line=line_num, raw=raw, value=False)

        # Numbers
        if re.fullmatch(r"\d+", text):
            return LiteralExpr(line=line_num, raw=raw, value=int(text))
        if re.fullmatch(r"\d+\.\d+", text):
            return LiteralExpr(line=line_num, raw=raw, value=float(text))

        # Possessive property access: weather's temp or data's user's name
        if "'s " in text:
            parts = [p.strip() for p in text.split("'s ") if p.strip()]
            if len(parts) >= 2 and all(re.fullmatch(IDENT, p) for p in parts):
                node: Expression = VariableExpr(line=line_num, raw=raw, name=parts[0])
                for attr in parts[1:]:
                    node = PropertyAccessExpr(line=line_num, raw=raw, target=node, attr=attr)
                return node

        # Dotted property access: weather.temp or data.user.name
        if "." in text:
            parts = text.split(".")
            if len(parts) >= 2 and all(re.fullmatch(IDENT, p) for p in parts):
                node = VariableExpr(line=line_num, raw=raw, name=parts[0])
                for attr in parts[1:]:
                    node = PropertyAccessExpr(line=line_num, raw=raw, target=node, attr=attr)
                return node

        # Known 0-argument action call in expression position
        if re.fullmatch(IDENT, text) and text in self._known_actions:
            return ActionCallExpr(line=line_num, raw=raw, name=text, args=[])

        # Variable reference
        if re.fullmatch(IDENT, text):
            return VariableExpr(line=line_num, raw=raw, name=text)

        raise EngSyntaxError(
            f'I could not understand the value "{text}". If this is text, wrap it in "double quotes".',
            line_number=line_num,
            source_line=raw,
        )

    @staticmethod
    def _is_wrapped_in_parens(text: str) -> bool:
        if not (text.startswith("(") and text.endswith(")")):
            return False
        depth = 0
        for idx, ch in enumerate(text):
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth == 0 and idx < len(text) - 1:
                    return False
        return depth == 0


def parse_source(
    source: str,
    enable_ai: bool = True,
    ai_normalizer: Optional[AINormalizer] = None,
    hint_callback: Optional[Callable[[str], None]] = None,
) -> Program:
    """Convenience function to parse ENG source text into a Program AST."""
    parser = Parser(ai_normalizer=ai_normalizer, enable_ai=enable_ai, hint_callback=hint_callback)
    return parser.parse(source)
