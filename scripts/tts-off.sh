#!/usr/bin/env bash
mkdir -p "${XDG_DATA_HOME:-$HOME/.local/share}/opencode"
touch "${XDG_DATA_HOME:-$HOME/.local/share}/opencode/tts-disabled"
killall say 2>/dev/null || true
echo "OpenCode TTS: OFF"
