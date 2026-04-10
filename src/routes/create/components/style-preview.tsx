import { useRef } from "react"
import { motion } from "motion/react"

import { useProjectStore } from "@/store/use-project-store"
import type { TemplateId } from "@/lib/types"
import { cn } from "@/lib/utils"

const RESOLUTION_DIMS: Record<string, [number, number]> = {
  "1080x1920": [1080, 1920],
  "1080x1080": [1080, 1080],
  "1920x1080": [1920, 1080],
}

// Max dimension the preview box can occupy (height-constrained by viewport)
const MAX_PREVIEW_HEIGHT = 440
const MAX_PREVIEW_WIDTH = 300

export function StylePreview() {
  const {
    template,
    templateConfig,
    fontFamily,
    fontSize,
    fontColor,
    textAlign,
    textX,
    textY,
    setTextPosition,
    lyrics,
    resolution,
  } = useProjectStore()

  const containerRef = useRef<HTMLDivElement>(null)
  const isDragging = useRef(false)

  const [compW, compH] = RESOLUTION_DIMS[resolution] ?? [1080, 1920]
  const scaleX = MAX_PREVIEW_WIDTH / compW
  const scaleY = MAX_PREVIEW_HEIGHT / compH
  const previewScale = Math.min(scaleX, scaleY)
  const previewW = Math.round(compW * previewScale)
  const previewH = Math.round(compH * previewScale)

  const scaledFontSize = Math.max(8, fontSize * previewScale * (compW / 1080))
  const sampleText =
    lyrics.find((l) => l.text.trim())?.text ?? "Your lyrics here"

  function onPointerDown(e: React.PointerEvent) {
    isDragging.current = true
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!isDragging.current || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))
    setTextPosition(x, y)
  }

  function onPointerUp() {
    isDragging.current = false
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-4">
      {/* Header */}
      <div
        className="flex w-full items-center justify-between"
        style={{ width: previewW }}
      >
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Preview
        </p>
        <p className="font-mono text-xs text-muted-foreground/60">
          {resolution.replace("x", " × ")}
        </p>
      </div>

      {/* Preview canvas */}
      <motion.div
        ref={containerRef}
        className="relative overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/10 select-none"
        style={{ width: previewW, height: previewH, ...bgStyle(template, templateConfig) }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      >
        {/* Subtle grid */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
            backgroundSize: `${previewW / 6}px ${previewH / 6}px`,
          }}
        />

        {/* Centre crosshair */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-px w-5 bg-white/15" />
          <div className="absolute h-5 w-px bg-white/15" />
        </div>

        {/* Draggable text block */}
        <div
          className="absolute cursor-grab active:cursor-grabbing"
          style={{
            left: `${textX}%`,
            top: `${textY}%`,
            transform: "translate(-50%, -50%)",
            touchAction: "none",
            zIndex: 10,
          }}
          onPointerDown={onPointerDown}
        >
          {/* Dashed selection frame */}
          <div className="absolute -inset-2 rounded border border-dashed border-amber/50 pointer-events-none" />

          {/* Drag handle dots */}
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 flex gap-0.5 pointer-events-none">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-1 w-1 rounded-full bg-amber/70" />
            ))}
          </div>

          <p
            style={{
              fontFamily,
              fontSize: scaledFontSize,
              color: fontColor,
              textAlign,
              lineHeight: 1.3,
              textShadow: "0 2px 12px rgba(0,0,0,0.9)",
              whiteSpace: "pre-wrap",
              maxWidth: previewW * 0.85,
              padding: "2px 6px",
              pointerEvents: "none",
            }}
          >
            {sampleText}
          </p>
        </div>
      </motion.div>

      {/* X / Y dials */}
      <div className="flex gap-3" style={{ width: previewW }}>
        <PositionDial
          label="X"
          value={textX}
          onChange={(v) => setTextPosition(v, textY)}
        />
        <PositionDial
          label="Y"
          value={textY}
          onChange={(v) => setTextPosition(textX, v)}
        />
        <button
          onClick={() => setTextPosition(50, 80)}
          className={cn(
            "shrink-0 self-center rounded-lg border border-border px-2.5 py-1.5",
            "text-xs text-muted-foreground transition-all hover:border-amber/40 hover:text-foreground",
          )}
        >
          Reset
        </button>
      </div>

      <p className="text-center text-[11px] text-muted-foreground/50">
        Drag the text to reposition it on the canvas
      </p>
    </div>
  )
}

interface PositionDialProps {
  label: string
  value: number
  onChange: (v: number) => void
}

function PositionDial({ label, value, onChange }: PositionDialProps) {
  const rounded = Math.round(value)

  function clamp(v: number) {
    return Math.max(0, Math.min(100, v))
  }

  return (
    <div className="flex flex-1 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-2.5 py-2">
      <span className="w-3 text-xs font-bold text-amber">{label}</span>

      <button
        onClick={() => onChange(clamp(rounded - 1))}
        className="flex h-5 w-5 items-center justify-center rounded text-base leading-none text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground"
      >
        −
      </button>

      <input
        type="number"
        value={rounded}
        min={0}
        max={100}
        onChange={(e) => {
          const v = parseInt(e.target.value)
          if (!isNaN(v)) onChange(clamp(v))
        }}
        className="w-10 bg-transparent text-center font-mono text-sm text-foreground outline-none"
      />

      <button
        onClick={() => onChange(clamp(rounded + 1))}
        className="flex h-5 w-5 items-center justify-center rounded text-base leading-none text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground"
      >
        +
      </button>

      <span className="text-xs text-muted-foreground/50">%</span>
    </div>
  )
}

function bgStyle(
  template: TemplateId,
  config: Record<string, unknown>,
): React.CSSProperties {
  switch (template) {
    case "solid-dark":
      return { background: "#0a0a0a" }
    case "solid-color":
      return { background: (config.bgColor as string) ?? "#1a3a5c" }
    case "gradient": {
      const from = (config.gradFrom as string) ?? "#1a0a2e"
      const to = (config.gradTo as string) ?? "#0d1f4a"
      return { background: `linear-gradient(135deg, ${from}, ${to})` }
    }
    case "image-bg": {
      const url = config.imageUrl as string | undefined
      if (url)
        return {
          backgroundImage: `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.55)), url(${url})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }
      return { background: "#111" }
    }
    case "stickman-melancholy":
      return { background: "#0d0d1a" }
    default:
      return { background: "#0a0a0a" }
  }
}
