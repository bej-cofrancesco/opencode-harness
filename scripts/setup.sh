#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OPENCODE_HOME="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
SUMMARIES_HOME="${XDG_DATA_HOME:-$HOME/.local/share}/opencode/summaries"

echo "==> opencode-harness setup"
echo "    repo: $ROOT"

mkdir -p "$OPENCODE_HOME/plugins" "$OPENCODE_HOME/commands" "$SUMMARIES_HOME"

if ! command -v opencode >/dev/null 2>&1; then
  echo "==> installing OpenCode"
  curl -fsSL https://opencode.ai/install | bash
else
  echo "==> OpenCode found: $(opencode --version 2>/dev/null || echo unknown)"
  echo "    If this is older than 1.x, upgrade with: npm i -g opencode-ai@latest"
fi

ln -sfn "$ROOT/AGENTS.md" "$OPENCODE_HOME/AGENTS.md"
ln -sfn "$ROOT/.opencode/plugins/change-summary.ts" "$OPENCODE_HOME/plugins/change-summary.ts"
ln -sfn "$ROOT/.opencode/plugins/speak-response.ts" "$OPENCODE_HOME/plugins/speak-response.ts"
ln -sfn "$ROOT/.opencode/commands/options.md" "$OPENCODE_HOME/commands/options.md"
ln -sfn "$ROOT/.opencode/commands/next.md" "$OPENCODE_HOME/commands/next.md"
ln -sfn "$ROOT/.opencode/commands/tts.md" "$OPENCODE_HOME/commands/tts.md"
ln -sfn "$ROOT/.opencode/commands/tts-on.md" "$OPENCODE_HOME/commands/tts-on.md"
ln -sfn "$ROOT/.opencode/commands/tts-off.md" "$OPENCODE_HOME/commands/tts-off.md"
ln -sfn "$ROOT/.opencode/commands/tts-stop.md" "$OPENCODE_HOME/commands/tts-stop.md"
ln -sfn "$ROOT/.opencode/commands/summary-on.md" "$OPENCODE_HOME/commands/summary-on.md"
ln -sfn "$ROOT/.opencode/commands/summary-off.md" "$OPENCODE_HOME/commands/summary-off.md"
chmod +x "$ROOT/scripts/tts-on.sh" "$ROOT/scripts/tts-off.sh" "$ROOT/scripts/tts-stop.sh"

echo "==> linked global OpenCode rules, plugin, and commands"

if [[ ! -f "$OPENCODE_HOME/opencode.json" ]]; then
  cp "$ROOT/opencode.json" "$OPENCODE_HOME/opencode.json"
  echo "==> wrote $OPENCODE_HOME/opencode.json"
else
  echo "==> left existing $OPENCODE_HOME/opencode.json in place"
  echo "    merge providers from $ROOT/opencode.json if Cursor is missing"
fi

chmod +x "$ROOT/scripts/setup.sh"

cat <<'EOF'

Next:
  1. Upgrade OpenCode if needed:  npm i -g opencode-ai@latest
  2. In any repo:                 opencode
  3. Connect Cursor:              opencode auth login -p cursor
  4. If that works for a week:    keep Cursor Pro, drop Ultra
  5. In Neovim:                   :PackerSync then <leader>os for the summary sidebar
  6. TTS:                         /tts  /tts-off  /tts-stop  (restart OpenCode first)

EOF
