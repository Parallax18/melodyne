import { useEffect, useRef, useState } from "react"
import { motion } from "motion/react"

import type { LyricLine } from "@/lib/types"

interface LyricTimingRowProps {
  line: LyricLine
  index: number
  isActive: boolean
  onUpdate: (changes: Partial<LyricLine>) => void
  onSeek: () => void
}

// Seconds → "m:ss.d" or "ss.d" for values under a minute
function formatTime(s: number): string {
  const abs = Math.max(0, s)
  const m = Math.floor(abs / 60)
  const sec = (abs % 60).toFixed(1).padStart(4, "0")
  return m > 0 ? `${m}:${sec}` : `${sec}s`
}

const SCRUB_SENSITIVITY = 0.05 // seconds per pixel

interface ScrubTimeProps {
  value: number
  onChange: (v: number) => void
  label: string
}

function ScrubTime({ value, onChange, label }: ScrubTimeProps) {
  const [editing, setEditing] = useState(false)
  const [inputVal, setInputVal] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const dragState = useRef<{ startX: number; startValue: number } | null>(null)
  const didDrag = useRef(false)

  function commitInput(raw: string) {
    const n = parseFloat(raw)
    if (!isNaN(n)) onChange(Math.max(0, Math.round(n * 10) / 10))
    setEditing(false)
  }

  function onMouseDown(e: React.MouseEvent) {
    if (editing) return
    e.stopPropagation()
    didDrag.current = false
    dragState.current = { startX: e.clientX, startValue: value }

    function onMouseMove(ev: MouseEvent) {
      if (!dragState.current) return
      const delta = (ev.clientX - dragState.current.startX) * SCRUB_SENSITIVITY
      if (Math.abs(delta) > 0.05) didDrag.current = true
      onChange(Math.max(0, Math.round((dragState.current.startValue + delta) * 10) / 10))
    }

    function onMouseUp() {
      dragState.current = null
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onMouseUp)
      // Only open edit mode on a plain click (no drag)
      if (!didDrag.current) {
        setInputVal(value.toFixed(1))
        setEditing(true)
      }
    }

    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
  }

  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={inputVal}
        onChange={(e) => setInputVal(e.target.value)}
        onBlur={() => commitInput(inputVal)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commitInput(inputVal)
          if (e.key === "Escape") setEditing(false)
          e.stopPropagation()
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-14 rounded bg-surface-3 px-1.5 py-0.5 text-center font-mono text-xs text-amber outline-none ring-1 ring-amber/60"
      />
    )
  }

  return (
    <span
      title={`${label} — drag to adjust, click to type`}
      onMouseDown={onMouseDown}
      className="select-none rounded bg-surface-3 px-2 py-0.5 font-mono text-xs text-muted-foreground transition-colors hover:bg-surface-3/80 hover:text-foreground"
      style={{ cursor: "ew-resize" }}
    >
      {formatTime(value)}
    </span>
  )
}

export function LyricTimingRow({
  line,
  index,
  isActive,
  onUpdate,
  onSeek,
}: LyricTimingRowProps) {
  const rowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isActive && rowRef.current) {
      rowRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" })
    }
  }, [isActive])

  const duration = Math.max(0, line.endTime - line.startTime)
  const durationStr =
    duration < 60 ? `${duration.toFixed(1)}s` : formatTime(duration)

  return (
    <motion.div
      ref={rowRef}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: index * 0.03,
        type: "spring",
        stiffness: 300,
        damping: 30,
      }}
      onClick={onSeek}
      className={`group flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
        isActive
          ? "border-amber/50 bg-amber/[0.08] shadow-[inset_3px_0_0_0_theme(colors.amber.DEFAULT)]"
          : "border-border bg-surface-2 hover:border-border/60 hover:bg-surface-3/40"
      }`}
    >
      {/* Line number / play hint */}
      <span className="w-5 shrink-0 text-center">
        <span className="text-xs text-muted-foreground/50 group-hover:hidden">
          {index + 1}
        </span>
        <svg
          className="mx-auto hidden h-3 w-3 text-amber group-hover:block"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M8 5.14v13.72L19 12 8 5.14z" />
        </svg>
      </span>

      {/* Editable text */}
      <input
        type="text"
        value={line.text}
        onChange={(e) => onUpdate({ text: e.target.value })}
        onClick={(e) => e.stopPropagation()}
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/40"
        placeholder="empty line"
      />

      {/* Scrub timing */}
      <div
        className="flex shrink-0 items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <ScrubTime
          label="Start"
          value={line.startTime}
          onChange={(v) => onUpdate({ startTime: v })}
        />
        <span className="text-xs text-muted-foreground/40">→</span>
        <ScrubTime
          label="End"
          value={line.endTime}
          onChange={(v) => onUpdate({ endTime: v })}
        />
      </div>

      {/* Duration */}
      <span className="w-10 shrink-0 text-right font-mono text-xs text-muted-foreground/40">
        {durationStr}
      </span>
    </motion.div>
  )
}
