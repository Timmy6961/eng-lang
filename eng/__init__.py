"""ENG — A plain-English programming language for everyone."""

__version__ = "1.0.0"

from eng.errors import EngError, EngRuntimeError, EngSyntaxError
from eng.interpreter import Interpreter, run_file, run_source
from eng.parser import Parser, parse_source

__all__ = [
    "__version__",
    "EngError",
    "EngSyntaxError",
    "EngRuntimeError",
    "Parser",
    "parse_source",
    "Interpreter",
    "run_source",
    "run_file",
]
