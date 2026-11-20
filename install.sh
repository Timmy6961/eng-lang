#!/usr/bin/env bash
set -euo pipefail

echo "Installing the ENG programming language..."

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v python3 >/dev/null 2>&1; then
    echo "Error: Python 3.11+ is required. Please install Python 3 first."
    exit 1
fi

# Install ENG in editable mode (supports PEP 668 Linux distros and virtualenvs)
if python3 -m pip install -e "$SCRIPT_DIR" 2>/dev/null; then
    true
else
    python3 -m pip install --user --break-system-packages -e "$SCRIPT_DIR"
fi

# Register .eng MIME type on Linux desktop environments when available
if [[ "$(uname -s)" == "Linux" ]] && command -v xdg-mime >/dev/null 2>&1; then
    MIME_DIR="${HOME}/.local/share/mime/packages"
    mkdir -p "$MIME_DIR"
    cat > "${MIME_DIR}/eng-lang.xml" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info">
  <mime-type type="text/x-eng">
    <comment>ENG Programming Language File</comment>
    <glob pattern="*.eng"/>
  </mime-type>
</mime-info>
EOF
    if command -v update-mime-database >/dev/null 2>&1; then
        update-mime-database "${HOME}/.local/share/mime" 2>/dev/null || true
    fi
fi

echo ""
echo "ENG installed successfully!"
echo "Try running:"
echo "  eng examples/hello.eng"
echo "  eng repl"
