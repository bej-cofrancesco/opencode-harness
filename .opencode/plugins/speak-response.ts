import { existsSync } from "node:fs"
import { mkdir, unlink, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import { spawn, type ChildProcess } from "node:child_process"

type PluginEvent = {
  type?: string
  properties?: Record<string, unknown>
}

const TTS_DIR = join(homedir(), ".local/share/opencode")
const DISABLED = join(TTS_DIR, "tts-disabled")
const SPEAK_FILE = join(TTS_DIR, "summaries", "speak.txt")

let speaking: ChildProcess | null = null

function stopSpeech() {
  if (speaking) {
    speaking.kill()
    speaking = null
  }
  spawn("killall", ["say"], { stdio: "ignore" })
}

function speakable(text: string) {
  let out = text
    .replace(/```[\s\S]*?```/g, " Code omitted. ")
    .replace(/`[^`]+`/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()

  if (out.length <= 420) return out

  const cut = out.slice(0, 420)
  const sentence = cut.lastIndexOf(". ")
  return `${sentence > 80 ? cut.slice(0, sentence + 1) : cut} That's the recap.`
}

function extractText(message: unknown) {
  if (!message || typeof message !== "object") return ""
  const parts = (message as { parts?: Array<{ type?: string; text?: string }> }).parts
  if (!Array.isArray(parts)) return ""
  return parts
    .filter((part) => part?.type === "text" && typeof part.text === "string")
    .map((part) => part.text || "")
    .join("\n")
}

async function setTtsEnabled(enabled: boolean) {
  await mkdir(TTS_DIR, { recursive: true })
  if (enabled) {
    if (existsSync(DISABLED)) await unlink(DISABLED)
    return
  }
  await writeFile(DISABLED, "", "utf8")
  stopSpeech()
}

async function applyTts(action: string) {
  const normalized = action.trim().toLowerCase()
  if (normalized === "stop") {
    stopSpeech()
    return "TTS: stopped speaking"
  }
  if (normalized === "off" || normalized === "disable") {
    await setTtsEnabled(false)
    return "TTS: off"
  }
  if (normalized === "on" || normalized === "enable") {
    await setTtsEnabled(true)
    return "TTS: on"
  }
  if (normalized === "toggle") {
    const next = existsSync(DISABLED)
    await setTtsEnabled(next)
    return next ? "TTS: on" : "TTS: off"
  }
  return existsSync(DISABLED) ? "TTS: off" : "TTS: on"
}

function commandName(event: PluginEvent) {
  const props = event.properties || {}
  const value = props.name || props.command || props.id || props.commandName
  return String(value || "")
    .replace(/^\//, "")
    .toLowerCase()
}

async function speak(text: string) {
  const spoken = speakable(text)
  if (!spoken || existsSync(DISABLED)) return

  await mkdir(join(TTS_DIR, "summaries"), { recursive: true })
  await writeFile(SPEAK_FILE, spoken, "utf8")
  stopSpeech()
  speaking = spawn("say", ["-r", "190", "-f", SPEAK_FILE], { stdio: "ignore" })
}

export const SpeakResponsePlugin = async ({
  client,
}: {
  client: {
    session: {
      messages: (args: { path: { id: string } }) => Promise<{ data?: unknown[] } | unknown[]>
    }
  }
}) => {
  async function speakLastAssistant(sessionId: string) {
    if (existsSync(DISABLED)) return

    const response = await client.session.messages({ path: { id: sessionId } })
    const messages = Array.isArray(response)
      ? response
      : Array.isArray((response as { data?: unknown[] }).data)
        ? (response as { data: unknown[] }).data
        : []

    const last = [...messages]
      .reverse()
      .find((message) => {
        const role =
          (message as { info?: { role?: string }; role?: string }).info?.role ||
          (message as { role?: string }).role
        return role === "assistant"
      })

    const full = extractText(last)
    if (!full.trim()) return
    await speak(full)
  }

  return {
    event: async ({ event }: { event: PluginEvent }) => {
      const type = event.type
      const sessionId = event.properties?.sessionID
      const name = commandName(event)

      if (
        (type === "command.executed" || type === "command.execute.before") &&
        name.startsWith("tts")
      ) {
        if (name === "tts-off" || name === "tts off") void applyTts("off")
        else if (name === "tts-on" || name === "tts on") void applyTts("on")
        else if (name === "tts-stop" || name === "tts stop") void applyTts("stop")
        else if (name === "tts") void applyTts("toggle")
      }

      if (type === "session.busy") {
        stopSpeech()
        return
      }

      if (type === "session.idle" && typeof sessionId === "string") {
        void speakLastAssistant(sessionId).catch(() => {})
        return
      }

      if (type === "question.asked") {
        const question =
          (typeof event.properties?.question === "string" && event.properties.question) ||
          (typeof event.properties?.text === "string" && event.properties.text) ||
          "The agent has a question for you."
        void speak(question).catch(() => {})
      }
    },
  }
}
