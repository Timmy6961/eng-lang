"""AST node definitions for the ENG programming language."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Optional


# ---------------------------------------------------------------------------
# Base Nodes
# ---------------------------------------------------------------------------

@dataclass
class Node:
    """Base class for all ENG AST nodes."""
    line: int = 0
    raw: str = ""


@dataclass
class Statement(Node):
    """Base class for executable statements."""


@dataclass
class Expression(Node):
    """Base class for value-producing expressions."""


# ---------------------------------------------------------------------------
# Expressions
# ---------------------------------------------------------------------------

@dataclass
class LiteralExpr(Expression):
    value: Any = None


@dataclass
class StringExpr(Expression):
    """A quoted string that may contain {variable} interpolations."""
    template: str = ""


@dataclass
class VariableExpr(Expression):
    name: str = ""


@dataclass
class PropertyAccessExpr(Expression):
    """Access a field on a dict/object, e.g. weather.temp or weather's temp."""
    target: Expression = field(default_factory=Expression)
    attr: str = ""


@dataclass
class ListLiteralExpr(Expression):
    items: list[Expression] = field(default_factory=list)


@dataclass
class BinaryOpExpr(Expression):
    op: str = ""  # '+', '-', '*', '/', '%'
    left: Expression = field(default_factory=Expression)
    right: Expression = field(default_factory=Expression)


@dataclass
class UnaryOpExpr(Expression):
    op: str = ""  # '-' or 'not'
    operand: Expression = field(default_factory=Expression)


@dataclass
class RandomNumberExpr(Expression):
    low: Expression = field(default_factory=Expression)
    high: Expression = field(default_factory=Expression)


@dataclass
class RandomItemExpr(Expression):
    collection: Expression = field(default_factory=Expression)


@dataclass
class ActionCallExpr(Expression):
    name: str = ""
    args: list[Expression] = field(default_factory=list)


@dataclass
class ComparisonExpr(Expression):
    op: str = ""  # '==', '!=', '>', '<', '>=', '<=', 'contains'
    left: Expression = field(default_factory=Expression)
    right: Expression = field(default_factory=Expression)


@dataclass
class LogicalExpr(Expression):
    op: str = ""  # 'and', 'or'
    left: Expression = field(default_factory=Expression)
    right: Expression = field(default_factory=Expression)


# ---------------------------------------------------------------------------
# Statements
# ---------------------------------------------------------------------------

@dataclass
class Program(Node):
    statements: list[Statement] = field(default_factory=list)


@dataclass
class AssignStmt(Statement):
    name: str = ""
    value: Expression = field(default_factory=Expression)


@dataclass
class UpdateVarStmt(Statement):
    """Math update or list add/remove: add, subtract, multiply, divide, put, remove."""
    op: str = ""  # 'add', 'subtract', 'multiply', 'divide', 'put', 'remove'
    target: str = ""
    value: Expression = field(default_factory=Expression)


@dataclass
class SayStmt(Statement):
    value: Expression = field(default_factory=Expression)


@dataclass
class AskStmt(Statement):
    prompt: Expression = field(default_factory=Expression)
    target: str = ""


@dataclass
class WaitStmt(Statement):
    seconds: Expression = field(default_factory=Expression)


@dataclass
class IfBranch:
    condition: Optional[Expression]  # None for 'otherwise' / 'else'
    body: list[Statement] = field(default_factory=list)
    line: int = 0


@dataclass
class IfStmt(Statement):
    branches: list[IfBranch] = field(default_factory=list)


@dataclass
class RepeatTimesStmt(Statement):
    count: Expression = field(default_factory=Expression)
    body: list[Statement] = field(default_factory=list)


@dataclass
class WhileStmt(Statement):
    condition: Expression = field(default_factory=Expression)
    body: list[Statement] = field(default_factory=list)


@dataclass
class ForEachStmt(Statement):
    item_var: str = ""
    collection: Expression = field(default_factory=Expression)
    body: list[Statement] = field(default_factory=list)


@dataclass
class BreakStmt(Statement):
    pass


@dataclass
class ActionDefStmt(Statement):
    name: str = ""
    params: list[str] = field(default_factory=list)
    body: list[Statement] = field(default_factory=list)


@dataclass
class ActionCallStmt(Statement):
    name: str = ""
    args: list[Expression] = field(default_factory=list)


@dataclass
class ReturnStmt(Statement):
    value: Optional[Expression] = None


# ---------------------------------------------------------------------------
# Real-World Power Module Statements
# ---------------------------------------------------------------------------

@dataclass
class HttpGetStmt(Statement):
    url: Expression = field(default_factory=Expression)
    target: str = ""


@dataclass
class StartWebServerStmt(Statement):
    port: Expression = field(default_factory=Expression)


@dataclass
class WebRouteStmt(Statement):
    route: str = ""
    body: list[Statement] = field(default_factory=list)


@dataclass
class SendBackStmt(Statement):
    value: Expression = field(default_factory=Expression)


@dataclass
class DiscordConnectStmt(Statement):
    token: Expression = field(default_factory=Expression)
    from_env: bool = False


@dataclass
class DiscordOnMessageStmt(Statement):
    trigger: str = ""
    match_type: str = "exact"  # "exact" ("says") or "prefix" ("starting with")
    body: list[Statement] = field(default_factory=list)


@dataclass
class ReplyWithStmt(Statement):
    value: Expression = field(default_factory=Expression)


# ---------------------------------------------------------------------------
# Extended Language Features (Records, Helpers, Canvas, Audio, Storage, Imports)
# ---------------------------------------------------------------------------

@dataclass
class RecordLiteralExpr(Expression):
    entries: list[tuple[str, Expression]] = field(default_factory=list)


@dataclass
class HelperExpr(Expression):
    fn: str = ""  # 'length', 'first', 'last', 'upper', 'lower'
    target: Expression = field(default_factory=Expression)


@dataclass
class SetPropertyStmt(Statement):
    target: str = ""
    attr: str = ""
    value: Expression = field(default_factory=Expression)


@dataclass
class ListTransformStmt(Statement):
    op: str = ""  # 'sort' or 'reverse'
    target: str = ""


@dataclass
class ImportStmt(Statement):
    path: Expression = field(default_factory=Expression)


@dataclass
class SpeakStmt(Statement):
    value: Expression = field(default_factory=Expression)


@dataclass
class PlaySoundStmt(Statement):
    sound: Expression = field(default_factory=Expression)


@dataclass
class CanvasCmdStmt(Statement):
    cmd: str = ""
    args: dict[str, Expression] = field(default_factory=dict)


@dataclass
class StorageSaveStmt(Statement):
    key: str = ""
    value: Expression = field(default_factory=Expression)


@dataclass
class StorageLoadStmt(Statement):
    key: str = ""
    target: str = ""

