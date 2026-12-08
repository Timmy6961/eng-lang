"""Tree-walking execution engine for the ENG programming language."""

from __future__ import annotations

import json
import random
import re
import time
from pathlib import Path
from typing import Any, Callable, Optional

from eng.ast_nodes import (
    ActionCallExpr,
    ActionCallStmt,
    ActionDefStmt,
    AskStmt,
    AssignStmt,
    BinaryOpExpr,
    BreakStmt,
    CanvasCmdStmt,
    ComparisonExpr,
    DiscordConnectStmt,
    DiscordOnMessageStmt,
    Expression,
    ForEachStmt,
    HelperExpr,
    HttpGetStmt,
    IfStmt,
    ImportStmt,
    ListLiteralExpr,
    ListTransformStmt,
    LiteralExpr,
    LogicalExpr,
    PlaySoundStmt,
    Program,
    PropertyAccessExpr,
    RandomItemExpr,
    RandomNumberExpr,
    RecordLiteralExpr,
    RepeatTimesStmt,
    ReplyWithStmt,
    ReturnStmt,
    SayStmt,
    SendBackStmt,
    SetPropertyStmt,
    SpeakStmt,
    StartWebServerStmt,
    Statement,
    StorageLoadStmt,
    StorageSaveStmt,
    StringExpr,
    UnaryOpExpr,
    UpdateVarStmt,
    VariableExpr,
    WaitStmt,
    WebRouteStmt,
    WhileStmt,
)
from eng.errors import EngRuntimeError
from eng.modules.discord_bot import EngDiscordBot
from eng.modules.web import EngWebServer, fetch_url
from eng.parser import parse_source


class _BreakSignal(Exception):
    pass


class _ReturnSignal(Exception):
    def __init__(self, value: Any = None) -> None:
        self.value = value


class _SendBackSignal(Exception):
    def __init__(self, value: Any = None) -> None:
        self.value = value


class _ReplySignal(Exception):
    def __init__(self, value: Any = None) -> None:
        self.value = value


class Environment:
    """Lexical variable scope supporting nested action calls."""

    def __init__(self, parent: Optional[Environment] = None) -> None:
        self.values: dict[str, Any] = {}
        self.parent = parent

    def get(self, name: str, line: int = 0, raw: str = "") -> Any:
        key = name.lower()
        if key in self.values:
            return self.values[key]
        if self.parent is not None:
            return self.parent.get(key, line=line, raw=raw)
        raise EngRuntimeError(
            f'I don\'t know what "{name}" is yet. Try defining it first, like: remember {name} is 0',
            line_number=line or None,
            source_line=raw or None,
        )

    def has(self, name: str) -> bool:
        key = name.lower()
        if key in self.values:
            return True
        return self.parent.has(key) if self.parent is not None else False

    def define_local(self, name: str, value: Any) -> None:
        self.values[name.lower()] = value

    def set(self, name: str, value: Any) -> None:
        """Update an existing variable in the nearest enclosing scope, or define locally."""
        key = name.lower()
        if key in self.values:
            self.values[key] = value
            return
        if self.parent is not None and self.parent.has(key):
            self.parent.set(key, value)
            return
        self.values[key] = value


def format_value(value: Any) -> str:
    """Format an ENG runtime value as clean, human-friendly text."""
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, list):
        return ", ".join(format_value(item) for item in value)
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def convert_user_input(text: str) -> Any:
    """Convert numeric user input to int/float automatically, else keep as string."""
    stripped = text.strip()
    if re.fullmatch(r"-?\d+", stripped):
        return int(stripped)
    if re.fullmatch(r"-?\d+\.\d+", stripped):
        return float(stripped)
    return text


class Interpreter:
    """Executes parsed ENG Program ASTs."""

    def __init__(
        self,
        output_fn: Callable[[str], None] = print,
        input_fn: Callable[[str], str] = input,
        sleep_fn: Callable[[float], None] = time.sleep,
        fetch_fn: Callable[[str], Any] = fetch_url,
    ) -> None:
        self.output_fn = output_fn
        self.input_fn = input_fn
        self.sleep_fn = sleep_fn
        self.fetch_fn = fetch_fn

        self.global_env = Environment()
        self.actions: dict[str, ActionDefStmt] = {}
        self.web_server: Optional[EngWebServer] = None
        self._web_server_requested: bool = False
        self.discord_bot: Optional[EngDiscordBot] = None
        self._discord_requested: bool = False

    def execute(self, program: Program, start_servers: bool = True) -> None:
        """Run all top-level statements in a Program."""
        for stmt in program.statements:
            self._exec_stmt(stmt, self.global_env)

        if start_servers:
            if self._web_server_requested and self.web_server is not None:
                self.web_server.serve_forever(output_fn=self.output_fn)
            elif self._discord_requested and self.discord_bot is not None:
                self.discord_bot.run(output_fn=self.output_fn)

    def execute_statement(self, stmt: Statement) -> None:
        """Execute a single statement in the global environment (used by REPL)."""
        self._exec_stmt(stmt, self.global_env)

    # -----------------------------------------------------------------------
    # Statement Execution
    # -----------------------------------------------------------------------

    def _exec_block(self, stmts: list[Statement], env: Environment) -> None:
        for stmt in stmts:
            self._exec_stmt(stmt, env)

    def _exec_stmt(self, stmt: Statement, env: Environment) -> None:
        if isinstance(stmt, AssignStmt):
            val = self._eval_expr(stmt.value, env)
            env.set(stmt.name, val)
            return

        if isinstance(stmt, UpdateVarStmt):
            self._exec_update(stmt, env)
            return

        if isinstance(stmt, SayStmt):
            val = self._eval_expr(stmt.value, env)
            self.output_fn(format_value(val))
            return

        if isinstance(stmt, AskStmt):
            prompt_val = format_value(self._eval_expr(stmt.prompt, env))
            prompt_str = prompt_val if prompt_val.endswith(" ") else prompt_val + " "
            raw_answer = self.input_fn(prompt_str)
            env.set(stmt.target, convert_user_input(raw_answer))
            return

        if isinstance(stmt, WaitStmt):
            secs = self._eval_expr(stmt.seconds, env)
            if not isinstance(secs, (int, float)) or isinstance(secs, bool) or secs < 0:
                raise EngRuntimeError(
                    f'Wait time must be a positive number of seconds, not "{secs}".',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            self.sleep_fn(float(secs))
            return

        if isinstance(stmt, IfStmt):
            for branch in stmt.branches:
                if branch.condition is None or self._is_truthy(self._eval_expr(branch.condition, env)):
                    self._exec_block(branch.body, env)
                    break
            return

        if isinstance(stmt, RepeatTimesStmt):
            count = self._eval_expr(stmt.count, env)
            if not isinstance(count, (int, float)) or isinstance(count, bool):
                raise EngRuntimeError(
                    f'Repeat count must be a number, not "{count}".',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            for _ in range(int(count)):
                try:
                    self._exec_block(stmt.body, env)
                except _BreakSignal:
                    break
            return

        if isinstance(stmt, WhileStmt):
            while self._is_truthy(self._eval_expr(stmt.condition, env)):
                try:
                    self._exec_block(stmt.body, env)
                except _BreakSignal:
                    break
            return

        if isinstance(stmt, ForEachStmt):
            coll = self._eval_expr(stmt.collection, env)
            if not isinstance(coll, list):
                raise EngRuntimeError(
                    f'You can only loop over a list with "for each", not "{format_value(coll)}".',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            for item in list(coll):
                env.set(stmt.item_var, item)
                try:
                    self._exec_block(stmt.body, env)
                except _BreakSignal:
                    break
            return

        if isinstance(stmt, BreakStmt):
            raise _BreakSignal()

        if isinstance(stmt, ActionDefStmt):
            self.actions[stmt.name.lower()] = stmt
            return

        if isinstance(stmt, ActionCallStmt):
            self._call_action(stmt.name, stmt.args, env, stmt.line, stmt.raw)
            return

        if isinstance(stmt, ReturnStmt):
            val = self._eval_expr(stmt.value, env) if stmt.value is not None else None
            raise _ReturnSignal(val)

        if isinstance(stmt, HttpGetStmt):
            url = format_value(self._eval_expr(stmt.url, env))
            data = self.fetch_fn(url)
            env.set(stmt.target, data)
            return

        if isinstance(stmt, StartWebServerStmt):
            port_val = self._eval_expr(stmt.port, env)
            if not isinstance(port_val, (int, float)) or isinstance(port_val, bool):
                raise EngRuntimeError(
                    f'Port must be a number (like 8080), not "{port_val}".',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            if self.web_server is None:
                self.web_server = EngWebServer(port=int(port_val))
            else:
                self.web_server.port = int(port_val)
            self._web_server_requested = True
            return

        if isinstance(stmt, WebRouteStmt):
            if self.web_server is None:
                self.web_server = EngWebServer(port=8080)

            body = stmt.body

            def route_handler(params: dict[str, Any]) -> Any:
                req_env = Environment(parent=self.global_env)
                for k, v in params.items():
                    req_env.define_local(k, v)
                try:
                    self._exec_block(body, req_env)
                except _SendBackSignal as sig:
                    return sig.value
                return ""

            self.web_server.add_route(stmt.route, route_handler)
            return

        if isinstance(stmt, SendBackStmt):
            val = self._eval_expr(stmt.value, env)
            raise _SendBackSignal(val)

        if isinstance(stmt, DiscordConnectStmt):
            if self.discord_bot is None:
                self.discord_bot = EngDiscordBot()
            tok = format_value(self._eval_expr(stmt.token, env))
            self.discord_bot.configure_token(tok, from_env=stmt.from_env)
            self._discord_requested = True
            return

        if isinstance(stmt, DiscordOnMessageStmt):
            if self.discord_bot is None:
                self.discord_bot = EngDiscordBot()

            body = stmt.body

            def msg_handler(ctx: dict[str, Any]) -> Optional[str]:
                msg_env = Environment(parent=self.global_env)
                for k, v in ctx.items():
                    msg_env.define_local(k, v)
                try:
                    self._exec_block(body, msg_env)
                except _ReplySignal as sig:
                    return format_value(sig.value)
                return None

            self.discord_bot.add_handler(stmt.trigger, stmt.match_type, msg_handler)
            return

        if isinstance(stmt, ReplyWithStmt):
            val = self._eval_expr(stmt.value, env)
            raise _ReplySignal(val)

        if isinstance(stmt, SetPropertyStmt):
            obj = env.get(stmt.target, line=stmt.line, raw=stmt.raw)
            if not isinstance(obj, dict):
                raise EngRuntimeError(
                    f'"{stmt.target}" is not a record, so I cannot set "{stmt.attr}" on it.',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            obj[stmt.attr] = self._eval_expr(stmt.value, env)
            return

        if isinstance(stmt, ListTransformStmt):
            coll = env.get(stmt.target, line=stmt.line, raw=stmt.raw)
            if not isinstance(coll, list):
                raise EngRuntimeError(
                    f'"{stmt.target}" must be a list to {stmt.op} it.',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            if stmt.op == "sort":
                try:
                    coll.sort()
                except TypeError:
                    coll.sort(key=format_value)
            elif stmt.op == "reverse":
                coll.reverse()
            return

        if isinstance(stmt, ImportStmt):
            rel_path = format_value(self._eval_expr(stmt.path, env))
            target_path = Path(rel_path)
            if not target_path.exists():
                raise EngRuntimeError(
                    f'Could not find file "{rel_path}" to import.',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            imported_prog = parse_source(target_path.read_text(encoding="utf-8"), enable_ai=False)
            self._exec_block(imported_prog.statements, self.global_env)
            return

        if isinstance(stmt, SpeakStmt):
            text = format_value(self._eval_expr(stmt.value, env))
            self.output_fn(f"[Speak] {text}")
            return

        if isinstance(stmt, PlaySoundStmt):
            sound = format_value(self._eval_expr(stmt.sound, env))
            self.output_fn(f"[Sound] {sound}")
            return

        if isinstance(stmt, CanvasCmdStmt):
            evaluated = {k: self._eval_expr(v, env) for k, v in stmt.args.items()}
            self.output_fn(f"[Canvas] {stmt.cmd} {evaluated}")
            return

        if isinstance(stmt, StorageSaveStmt):
            val = self._eval_expr(stmt.value, env)
            store_path = Path(".eng_storage.json")
            data = json.loads(store_path.read_text(encoding="utf-8")) if store_path.exists() else {}
            data[stmt.key] = val
            store_path.write_text(json.dumps(data, indent=2), encoding="utf-8")
            return

        if isinstance(stmt, StorageLoadStmt):
            store_path = Path(".eng_storage.json")
            data = json.loads(store_path.read_text(encoding="utf-8")) if store_path.exists() else {}
            if stmt.key not in data:
                raise EngRuntimeError(
                    f'Nothing saved under "{stmt.key}" in storage yet.',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            env.set(stmt.target, data[stmt.key])
            return

        raise EngRuntimeError(
            f"Unsupported statement type: {type(stmt).__name__}",
            line_number=stmt.line,
            source_line=stmt.raw,
        )

    def _exec_update(self, stmt: UpdateVarStmt, env: Environment) -> None:
        current = env.get(stmt.target, line=stmt.line, raw=stmt.raw)
        val = self._eval_expr(stmt.value, env)

        if stmt.op == "put":
            if not isinstance(current, list):
                raise EngRuntimeError(
                    f'"{stmt.target}" is not a list, so I cannot put items into it.',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            current.append(val)
            return

        if stmt.op == "remove":
            if not isinstance(current, list):
                raise EngRuntimeError(
                    f'"{stmt.target}" is not a list, so I cannot remove items from it.',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            try:
                current.remove(val)
            except ValueError:
                raise EngRuntimeError(
                    f'"{format_value(val)}" is not in the list "{stmt.target}".',
                    line_number=stmt.line,
                    source_line=stmt.raw,
                ) from None
            return

        if stmt.op == "add":
            if isinstance(current, list):
                current.append(val)
                return
            if isinstance(current, (int, float)) and not isinstance(current, bool) and isinstance(val, (int, float)) and not isinstance(val, bool):
                env.set(stmt.target, current + val)
                return
            if isinstance(current, str):
                env.set(stmt.target, current + format_value(val))
                return
            raise EngRuntimeError(
                f'Cannot add "{format_value(val)}" to "{stmt.target}".',
                line_number=stmt.line,
                source_line=stmt.raw,
            )

        if not (isinstance(current, (int, float)) and not isinstance(current, bool)):
            raise EngRuntimeError(
                f'"{stmt.target}" must be a number to do math on it.',
                line_number=stmt.line,
                source_line=stmt.raw,
            )
        if not (isinstance(val, (int, float)) and not isinstance(val, bool)):
            raise EngRuntimeError(
                f'Expected a number for math, not "{format_value(val)}".',
                line_number=stmt.line,
                source_line=stmt.raw,
            )

        if stmt.op == "subtract":
            env.set(stmt.target, current - val)
        elif stmt.op == "multiply":
            env.set(stmt.target, current * val)
        elif stmt.op == "divide":
            if val == 0:
                raise EngRuntimeError(
                    "You cannot divide by zero!",
                    line_number=stmt.line,
                    source_line=stmt.raw,
                )
            result = current / val
            env.set(stmt.target, int(result) if result.is_integer() else result)

    def _call_action(
        self,
        name: str,
        arg_exprs: list[Expression],
        env: Environment,
        line: int,
        raw: str,
    ) -> Any:
        key = name.lower()
        action = self.actions.get(key)
        if action is None:
            raise EngRuntimeError(
                f'I don\'t know an action called "{name}". Define it first with: to {name}:',
                line_number=line,
                source_line=raw,
            )
        if len(arg_exprs) != len(action.params):
            raise EngRuntimeError(
                f'Action "{name}" expects {len(action.params)} value(s), but you gave {len(arg_exprs)}.',
                line_number=line,
                source_line=raw,
            )

        call_env = Environment(parent=self.global_env)
        for param_name, arg_expr in zip(action.params, arg_exprs):
            call_env.define_local(param_name, self._eval_expr(arg_expr, env))

        try:
            self._exec_block(action.body, call_env)
        except _ReturnSignal as sig:
            return sig.value
        return None

    # -----------------------------------------------------------------------
    # Expression Evaluation
    # -----------------------------------------------------------------------

    def _eval_expr(self, expr: Expression, env: Environment) -> Any:
        if isinstance(expr, LiteralExpr):
            return expr.value

        if isinstance(expr, StringExpr):
            return self._interpolate(expr.template, env, expr.line, expr.raw)

        if isinstance(expr, VariableExpr):
            return env.get(expr.name, line=expr.line, raw=expr.raw)

        if isinstance(expr, PropertyAccessExpr):
            obj = self._eval_expr(expr.target, env)
            return self._get_property(obj, expr.attr, expr.line, expr.raw)

        if isinstance(expr, ListLiteralExpr):
            return [self._eval_expr(item, env) for item in expr.items]

        if isinstance(expr, RecordLiteralExpr):
            return {k: self._eval_expr(v, env) for k, v in expr.entries}

        if isinstance(expr, HelperExpr):
            target = self._eval_expr(expr.target, env)
            if expr.fn == "length":
                if isinstance(target, (list, str, dict)):
                    return len(target)
                raise EngRuntimeError(
                    f'Cannot get length of "{format_value(target)}".',
                    line_number=expr.line,
                    source_line=expr.raw,
                )
            if expr.fn == "first":
                if not isinstance(target, list) or not target:
                    raise EngRuntimeError(
                        "Cannot get first item because the list is empty or not a list.",
                        line_number=expr.line,
                        source_line=expr.raw,
                    )
                return target[0]
            if expr.fn == "last":
                if not isinstance(target, list) or not target:
                    raise EngRuntimeError(
                        "Cannot get last item because the list is empty or not a list.",
                        line_number=expr.line,
                        source_line=expr.raw,
                    )
                return target[-1]
            if expr.fn == "upper":
                return format_value(target).upper()
            if expr.fn == "lower":
                return format_value(target).lower()

        if isinstance(expr, RandomNumberExpr):
            lo = self._eval_expr(expr.low, env)
            hi = self._eval_expr(expr.high, env)
            if not (isinstance(lo, (int, float)) and isinstance(hi, (int, float))):
                raise EngRuntimeError(
                    "Random number bounds must be numbers.",
                    line_number=expr.line,
                    source_line=expr.raw,
                )
            lo_i, hi_i = int(lo), int(hi)
            if lo_i > hi_i:
                lo_i, hi_i = hi_i, lo_i
            return random.randint(lo_i, hi_i)

        if isinstance(expr, RandomItemExpr):
            coll = self._eval_expr(expr.collection, env)
            if not isinstance(coll, list) or not coll:
                raise EngRuntimeError(
                    "Cannot pick a random item because the list is empty or not a list.",
                    line_number=expr.line,
                    source_line=expr.raw,
                )
            return random.choice(coll)

        if isinstance(expr, ActionCallExpr):
            return self._call_action(expr.name, expr.args, env, expr.line, expr.raw)

        if isinstance(expr, UnaryOpExpr):
            val = self._eval_expr(expr.operand, env)
            if expr.op == "-":
                if not isinstance(val, (int, float)) or isinstance(val, bool):
                    raise EngRuntimeError(
                        f'Cannot negate "{format_value(val)}".',
                        line_number=expr.line,
                        source_line=expr.raw,
                    )
                return -val
            if expr.op == "not":
                return not self._is_truthy(val)

        if isinstance(expr, BinaryOpExpr):
            left = self._eval_expr(expr.left, env)
            right = self._eval_expr(expr.right, env)
            return self._eval_binary(expr.op, left, right, expr.line, expr.raw)

        if isinstance(expr, ComparisonExpr):
            left = self._eval_expr(expr.left, env)
            right = self._eval_expr(expr.right, env)
            return self._eval_comparison(expr.op, left, right, expr.line, expr.raw)

        if isinstance(expr, LogicalExpr):
            left = self._eval_expr(expr.left, env)
            if expr.op == "and":
                return self._is_truthy(left) and self._is_truthy(self._eval_expr(expr.right, env))
            if expr.op == "or":
                return self._is_truthy(left) or self._is_truthy(self._eval_expr(expr.right, env))

        raise EngRuntimeError(
            f"Could not evaluate expression: {type(expr).__name__}",
            line_number=expr.line,
            source_line=expr.raw,
        )

    def _eval_binary(self, op: str, left: Any, right: Any, line: int, raw: str) -> Any:
        if op == "+" and (isinstance(left, str) or isinstance(right, str)):
            return format_value(left) + format_value(right)

        if not (
            isinstance(left, (int, float))
            and not isinstance(left, bool)
            and isinstance(right, (int, float))
            and not isinstance(right, bool)
        ):
            raise EngRuntimeError(
                f'Cannot do "{op}" between "{format_value(left)}" and "{format_value(right)}".',
                line_number=line,
                source_line=raw,
            )

        if op == "+":
            return left + right
        if op == "-":
            return left - right
        if op == "*":
            return left * right
        if op == "/":
            if right == 0:
                raise EngRuntimeError("You cannot divide by zero!", line_number=line, source_line=raw)
            res = left / right
            return int(res) if res.is_integer() else res
        if op == "%":
            if right == 0:
                raise EngRuntimeError("You cannot divide by zero!", line_number=line, source_line=raw)
            return left % right
        raise EngRuntimeError(f'Unknown operator "{op}".', line_number=line, source_line=raw)

    def _eval_comparison(self, op: str, left: Any, right: Any, line: int, raw: str) -> bool:
        if op == "==":
            return left == right
        if op == "!=":
            return left != right
        if op == "contains":
            if isinstance(left, str):
                return format_value(right).lower() in left.lower()
            if isinstance(left, (list, dict)):
                return right in left
            return False
        try:
            if op == ">":
                return left > right
            if op == "<":
                return left < right
            if op == ">=":
                return left >= right
            if op == "<=":
                return left <= right
        except TypeError:
            raise EngRuntimeError(
                f'Cannot compare "{format_value(left)}" and "{format_value(right)}".',
                line_number=line,
                source_line=raw,
            ) from None
        return False

    def _get_property(self, obj: Any, attr: str, line: int, raw: str) -> Any:
        if isinstance(obj, dict):
            if attr in obj:
                return obj[attr]
            # Case-insensitive fallback
            attr_low = attr.lower()
            for k, v in obj.items():
                if str(k).lower() == attr_low:
                    return v
            raise EngRuntimeError(
                f'Could not find "{attr}" in the data.',
                line_number=line,
                source_line=raw,
            )
        raise EngRuntimeError(
            f'Cannot look up "{attr}" on "{format_value(obj)}".',
            line_number=line,
            source_line=raw,
        )

    def _interpolate(self, template: str, env: Environment, line: int, raw: str) -> str:
        """Replace `{var}`, `{obj.field}`, or `{obj's field}` inside strings."""
        pattern = re.compile(r"\{([^{}]+)\}")

        def replacer(match: re.Match[str]) -> str:
            expr_text = match.group(1).strip()
            low = expr_text.lower()

            if "'s " in low:
                parts = [p.strip() for p in low.split("'s ") if p.strip()]
                val = env.get(parts[0], line=line, raw=raw)
                for attr in parts[1:]:
                    val = self._get_property(val, attr, line, raw)
                return format_value(val)

            if "." in low:
                parts = [p.strip() for p in low.split(".") if p.strip()]
                val = env.get(parts[0], line=line, raw=raw)
                for attr in parts[1:]:
                    val = self._get_property(val, attr, line, raw)
                return format_value(val)

            val = env.get(low, line=line, raw=raw)
            return format_value(val)

        return pattern.sub(replacer, template)

    @staticmethod
    def _is_truthy(value: Any) -> bool:
        return bool(value)


def run_source(
    source: str,
    *,
    enable_ai: bool = True,
    start_servers: bool = True,
    output_fn: Callable[[str], None] = print,
    input_fn: Callable[[str], str] = input,
    sleep_fn: Callable[[float], None] = time.sleep,
    fetch_fn: Callable[[str], Any] = fetch_url,
) -> Interpreter:
    """Parse and run ENG source code, returning the Interpreter instance."""
    program = parse_source(source, enable_ai=enable_ai, hint_callback=output_fn)
    interp = Interpreter(
        output_fn=output_fn,
        input_fn=input_fn,
        sleep_fn=sleep_fn,
        fetch_fn=fetch_fn,
    )
    interp.execute(program, start_servers=start_servers)
    return interp


def run_file(
    filepath: str | Path,
    *,
    enable_ai: bool = True,
    start_servers: bool = True,
    output_fn: Callable[[str], None] = print,
    input_fn: Callable[[str], str] = input,
) -> Interpreter:
    """Read, parse, and run an `.eng` file."""
    path = Path(filepath)
    if not path.exists():
        raise EngRuntimeError(f'Could not find the file "{filepath}".')
    source = path.read_text(encoding="utf-8")
    return run_source(
        source,
        enable_ai=enable_ai,
        start_servers=start_servers,
        output_fn=output_fn,
        input_fn=input_fn,
    )
