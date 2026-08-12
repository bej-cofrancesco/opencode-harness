# OpenCode harness

Terminal pairing: OpenCode in tmux, Neovim summary sidebar, **Cursor as the model**.

If Cursor works inside OpenCode, stay on **Cursor Pro** (~$20). Ultra/Max is only worth it if Auto volume in the desktop/CLI still matters.

## Layout

Keep your current tmux split:

- left ~80%: Neovim
- top-right: shell
- bottom-right: `opencode`

`<leader>os` opens a summary column in Neovim. It refreshes as the agent edits files.

## Cursor inside OpenCode

OpenCode owns the tools and protocol. Cursor is just the model, via [cursor-opencode-provider](https://github.com/oakimov/cursor-opencode-provider).

```bash
./scripts/setup.sh   # already run once; safe to run again
opencode
```

Cursor is **not** in `/connect`. That list is only built-in providers (Anthropic, Google, z.ai, …). Cursor is a plugin, so log in from the shell:

```bash
opencode auth login -p cursor
```

Pick **Cursor account (browser login)** or paste a `crsr_...` key from [cursor.com/settings](https://cursor.com/settings). Then restart OpenCode and `/models` → `cursor/auto`.

If that provider works for a week of real work, drop Ultra and keep **Pro**. If it flakes, fall back to `cursor-agent` in the tmux pane.

Do not run Cursor Auto and OpenCode on the same files at the same time.

## Protocol

Global rules live in `AGENTS.md` (symlinked to `~/.config/opencode/AGENTS.md`):

1. Options + recommendation when choosing an approach
2. One reviewable slice
3. Summary + wait

Commands:

- `/options` — force the options step
- `/next` — continue with the next slice

Project `AGENTS.md` / `.cursor/rules` still apply when you are in that repo.

## Neovim

Packer entry is already added in `custom-nvim`. Run `:PackerSync`, then:

| Key | Action |
|---|---|
| `<leader>os` | Toggle summary sidebar |
| `<leader>or` | Refresh summary |
| `:OpencodeSummary` | Same as toggle |

Summaries are written to `~/.local/share/opencode/summaries/<project>/latest.md`, not into the git repo.

## Voice

**In (dictation):** Superwhisper hotkey while the OpenCode prompt is focused, then Enter. Superwhisper’s popup is for speaking the *next* prompt, not readout.

**Out (TTS):** when a turn finishes, macOS `say` reads a short recap (code omitted). Restart OpenCode after setup so the plugin loads.

In the OpenCode prompt:

| Command | Effect |
|---|---|
| `/tts` | Toggle readout |
| `/tts-on` | Enable readout |
| `/tts-off` | Disable readout |
| `/tts-stop` | Stop current speech |
| `/summary-on` | Enable diff summaries |
| `/summary-off` | Disable diff summaries |

You can also say “tts off” or “stop reading out loud”. Shell fallbacks:

```bash
./scripts/tts-stop.sh   # interrupt current speech
./scripts/tts-off.sh    # disable readout
./scripts/tts-on.sh     # enable readout
```
