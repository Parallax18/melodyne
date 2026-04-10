import { motion } from "motion/react"

import type { LyricLine } from "@/lib/types"
import { formatDuration } from "@/lib/audio-utils"

interface LyricTimingRowProps {
  line: LyricLine
  index: number
  isActive: boolean
  onUpdate: (changes: Partial<LyricLine>) => void
  onSetActive: () => void
}

export function LyricTimingRow({
  line,
  index,
  isActive,
  onUpdate,
  onSetActive,
}: LyricTimingRowProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, type: "spring", stiffness: 300, damping: 30 }}
      className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
        isActive
          ? "border-amber/40 bg-amber/5"
          : "border-border bg-surface-2 hover:border-border/60"
      }`}
    >
      {/* Line number */}
      <span className="w-5 shrink-0 text-center text-xs text-muted-foreground/60">
        {index + 1}
      </span>

      {/* Text */}
      <button
        onClick={onSetActive}
        className="flex-1 truncate text-left text-sm text-foreground"
      >
        {line.text || <span className="text-muted-foreground italic">empty line</span>}
      </button>

      {/* Timing inputs */}
      <div className="flex shrink-0 items-center gap-1.5">
        <input
          type="number"
          value={line.startTime.toFixed(1)}
          step={0.1}
          min={0}
          onChange={(e) =>
            onUpdate({ startTime: parseFloat(e.target.value) || 0 })
          }
          className="w-16 rounded border border-border bg-surface-3 px-1.5 py-0.5 text-center font-mono text-xs text-foreground outline-none focus:border-amber/60"
        />
        <span className="text-xs text-muted-foreground">→</span>
        <input
          type="number"
          value={line.endTime.toFixed(1)}
          step={0.1}
          min={0}
          onChange={(e) =>
            onUpdate({ endTime: parseFloat(e.target.value) || 0 })
          }
          className="w-16 rounded border border-border bg-surface-3 px-1.5 py-0.5 text-center font-mono text-xs text-foreground outline-none focus:border-amber/60"
        />
      </div>

      <span className="w-12 shrink-0 text-right font-mono text-xs text-muted-foreground/60">
        {formatDuration(line.endTime - line.startTime)}
      </span>
    </motion.div>
  )
}
