import { existsSync } from "node:fs"
import { appendFile, mkdir, unlink, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"

type PluginEvent = {
  type?: string
  properties?: Record<string, unknown>
  [key: string]: unknown
}

const SUMMARY_DISABLED = join(homedir(), ".local/share/opencode/summary-disabled")

function summaryEnabled() {
  return !existsSync(SUMMARY_DISABLED)
}

async function applySummary(action: string) {
  const normalized = action.trim().toLowerCase()
  await mkdir(join(homedir(), ".local/share/opencode"), { recursive: true })
  if (normalized === "off" || normalized === "disable") {
    await writeFile(SUMMARY_DISABLED, "", "utf8")
    return "Summaries: off"
  }
  if (normalized === "on" || normalized === "enable") {
    if (existsSync(SUMMARY_DISABLED)) await unlink(SUMMARY_DISABLED)
    return "Summaries: on"
  }
  if (normalized === "toggle") {
    if (summaryEnabled()) {
      await writeFile(SUMMARY_DISABLED, "", "utf8")
      return "Summaries: off"
    }
    if (existsSync(SUMMARY_DISABLED)) await unlink(SUMMARY_DISABLED)
    return "Summaries: on"
  }
  return summaryEnabled() ? "Summaries: on" : "Summaries: off"
}

function commandName(event: PluginEvent) {
  const props = event.properties || {}
  const value = props.name || props.command || props.id || props.commandName
  return String(value || "")
    .replace(/^\//, "")
    .toLowerCase()
}

function projectKey(directory: string) {
  return directory.replace(/^\//, "").replace(/\//g, "__")
}

function summaryDir(directory: string) {
  return join(homedir(), ".local/share/opencode/summaries", projectKey(directory))
}

function pickPath(value: Record<string, unknown> | undefined) {
  if (!value) return null
  const keys = ["filePath", "filepath", "path", "file", "uri"]
  for (const key of keys) {
    const item = value[key]
    if (typeof item === "string" && item.length > 0) return item
  }
  return null
}

type Shell = (
  strings: TemplateStringsArray,
  ...values: string[]
) => Promise<{ text?: () => string; exitCode?: number } | string>

function shellText(result: unknown) {
  if (!result) return ""
  if (typeof result === "string") return result
  const value = result as { text?: () => string; stdout?: string }
  if (typeof value.text === "function") return value.text()
  if (typeof value.stdout === "string") return value.stdout
  return String(result)
}

async function hasGitHead($: Shell, directory: string) {
  try {
    const result = await $`git -C ${directory} rev-parse --verify HEAD`
    const text = shellText(result)
    if (/fatal:|unknown revision/i.test(text)) return false
    return true
  } catch {
    return false
  }
}

async function gitDiffStat($: Shell, directory: string, file?: string | null) {
  try {
    const inside = shellText(await $`git -C ${directory} rev-parse --is-inside-work-tree`).trim()
    if (inside !== "true") return "(not a git repo)"

    const head = await hasGitHead($, directory)
    const result = file
      ? head
        ? await $`git -C ${directory} diff --stat HEAD -- ${file}`
        : await $`git -C ${directory} diff --stat -- ${file}`
      : head
        ? await $`git -C ${directory} diff --stat HEAD`
        : await $`git -C ${directory} diff --stat`

    const text = shellText(result).trim()
    if (/fatal:/i.test(text)) return "(no commits yet)"
    return text || "(no diff yet)"
  } catch {
    return "(git diff unavailable)"
  }
}

function formatEntry(input: {
  title: string
  path?: string | null
  stat: string
  extra?: string
}) {
  const when = new Date().toLocaleString()
  const lines = [`# ${input.title}`, "", `- When: ${when}`]
  if (input.path) lines.push(`- File: \`${input.path}\``)
  if (input.extra) lines.push(`- Note: ${input.extra}`)
  lines.push("", "## Diff stat", "", "```", input.stat, "```", "")
  return `${lines.join("\n")}\n`
}

export const ChangeSummaryPlugin = async ({
  directory,
  $,
}: {
  directory: string
  $: Shell
}) => {
  const dir = summaryDir(directory)
  await mkdir(dir, { recursive: true })

  async function publish(markdown: string, meta: Record<string, unknown>) {
    await writeFile(join(dir, "latest.md"), markdown, "utf8")
    await writeFile(join(dir, "cwd"), `${directory}\n`, "utf8")
    await appendFile(
      join(dir, "journal.jsonl"),
      `${JSON.stringify({ ts: Date.now(), directory, ...meta })}\n`,
      "utf8",
    )
  }

  return {
    event: async ({ event }: { event: PluginEvent }) => {
      const type = event.type
      const name = commandName(event)
      if (
        (type === "command.executed" || type === "command.execute.before") &&
        name.startsWith("summary")
      ) {
        if (name === "summary-off") void applySummary("off")
        else if (name === "summary-on") void applySummary("on")
        else if (name === "summary") void applySummary("toggle")
      }

      if (!summaryEnabled()) return

      if (type === "file.edited") {
        const path =
          pickPath(event.properties) ||
          pickPath(event) ||
          (typeof event.file === "string" ? event.file : null)
        const stat = await gitDiffStat($, directory, path)
        await publish(
          formatEntry({ title: "File edited", path, stat }),
          { type, path },
        )
      }

      if (type === "session.diff" || type === "session.idle") {
        const stat = await gitDiffStat($, directory)
        await publish(
          formatEntry({
            title: type === "session.idle" ? "Turn complete" : "Session diff",
            stat,
            extra: "Review this slice, then tell OpenCode to continue or adjust.",
          }),
          { type },
        )
      }
    },

    "tool.execute.after": async (
      input: { tool?: string },
      output: { args?: Record<string, unknown> },
    ) => {
      if (!summaryEnabled()) return
      const tool = (input.tool || "").toLowerCase()
      if (!/write|edit|apply|patch|strreplace/.test(tool)) return

      const path = pickPath(output.args)
      const stat = await gitDiffStat($, directory, path)
      await publish(
        formatEntry({
          title: `Tool: ${input.tool || "edit"}`,
          path,
          stat,
        }),
        { type: "tool.execute.after", tool: input.tool, path },
      )
    },
  }
}
