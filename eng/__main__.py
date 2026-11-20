"""Allow running ENG with `python -m eng`."""

import sys

from eng.cli import main

if __name__ == "__main__":
    sys.exit(main())
