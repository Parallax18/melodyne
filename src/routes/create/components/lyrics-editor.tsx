import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"

import { useProjectStore } from "@/store/use-project-store"
import type { LyricDisplayMode } from "@/lib/types"
import { distributeTimestamps } from "@/lib/audio-utils"
import { cn } from "@/lib/utils"
import { LyricTimingRow } from "./lyric-timing-row"

const DISPLAY_MODES: { id: LyricDisplayMode; label: string; desc: string }[] =
  [
    { id: "subtitle", label: "Subtitle", desc: "Lines fade in/out at bottom" },
    { id: "karaoke", label: "Karaoke", desc: "Word-by-word color fill" },
    { id: "stacked", label: "Stacked", desc: "Last 3 lines stack vertically" },
    { id: "fade", label: "Fade", desc: "Full-screen crossfade" },
  ]

export function LyricsEditor() {
  const {
    lyrics,
    displayMode,
    audioDuration,
    trimStart,
    trimEnd,
    setLyrics,
    updateLyricLine,
    setDisplayMode,
  } = useProjectStore()

  const [rawText, setRawText] = useState("")
  const [activeLineId, setActiveLineId] = useState<string | null>(null)
  const [mode, setMode] = useState<"input" | "timing">(
    lyrics.length > 0 ? "timing" : "input",
  )

  function autoSplit() {
    const lines = rawText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length === 0) return

    // Use the trimmed window; fall back to full duration if no trim is set yet
    const effectiveDuration =
      trimEnd > trimStart ? trimEnd - trimStart : audioDuration || 60

    const timestamps = distributeTimestamps(lines.length, effectiveDuration)
    const lyricLines = lines.map((text, i) => ({
      id: crypto.randomUUID(),
      text,
      startTime: timestamps[i]!.startTime,
      endTime: timestamps[i]!.endTime,
    }))
    setLyrics(lyricLines)
    setMode("timing")
  }

  return (
    <div className="flex h-full flex-col gap-5">
      <div>
        <h2 className="font-heading text-2xl font-semibold">Lyrics</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste your lyrics and sync them to the audio
        </p>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-2">
        {(["input", "timing"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={cn(
              "rounded-lg px-4 py-1.5 text-sm font-medium transition-all",
              mode === m
                ? "bg-amber text-background"
                : "bg-surface-2 text-muted-foreground hover:text-foreground",
            )}
          >
            {m === "input" ? "Edit Text" : `Timing (${lyrics.length})`}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {mode === "input" ? (
          <motion.div
            key="input"
            className="flex flex-1 flex-col gap-3"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"Paste your lyrics here…\nOne line per verse"}
              className="flex-1 resize-none rounded-xl border border-border bg-surface-2 p-4 text-sm text-foreground outline-none placeholder:text-muted-foreground/50 focus:border-amber/40"
            />
            <button
              onClick={autoSplit}
              disabled={!rawText.trim()}
              className="flex items-center justify-center gap-2 rounded-xl bg-amber py-3 text-sm font-semibold text-background transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Auto-split lines
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="timing"
            className="flex flex-1 flex-col gap-3 overflow-hidden"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            {lyrics.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border">
                <p className="text-sm text-muted-foreground">
                  No lyrics yet — switch to Edit Text to add some
                </p>
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
                {lyrics.map((line, i) => (
                  <LyricTimingRow
                    key={line.id}
                    line={line}
                    index={i}
                    isActive={activeLineId === line.id}
                    onUpdate={(changes) => updateLyricLine(line.id, changes)}
                    onSetActive={() => setActiveLineId(line.id)}
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Display mode selector */}
      <div className="shrink-0">
        <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Display Mode
        </p>
        <div className="grid grid-cols-2 gap-2">
          {DISPLAY_MODES.map((dm) => (
            <button
              key={dm.id}
              onClick={() => setDisplayMode(dm.id)}
              className={cn(
                "rounded-xl border p-3 text-left transition-all",
                displayMode === dm.id
                  ? "border-amber/60 bg-amber/10 text-foreground"
                  : "border-border bg-surface-2 text-muted-foreground hover:border-border/60 hover:text-foreground",
              )}
            >
              <p className="text-sm font-medium">{dm.label}</p>
              <p className="mt-0.5 text-xs opacity-70">{dm.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
