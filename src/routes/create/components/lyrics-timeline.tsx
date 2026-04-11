import { useEffect, useRef, useState } from "react"

import type { LyricLine } from "@/lib/types"

const RULER_H = 28
const MIN_BLOCK_PX = 16
const MIN_BLOCK_DUR = 0.1

function snap(n: number) {
  return Math.round(n * 10) / 10
}

function rulerInterval(pxPerSec: number): number {
  const secsPerTarget = 70 / pxPerSec
  const nice = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]
  return nice.find((n) => n >= secsPerTarget) ?? 300
}

function fmtRuler(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return m > 0 ? `${m}:${String(sec).padStart(2, "0")}` : `${sec}s`
}

// ── Block ────────────────────────────────────────────────────────────────────

interface BlockProps {
  line: LyricLine
  isActive: boolean
  isFocused: boolean
  pxPerSec: number
  duration: number
  onUpdate: (c: Partial<LyricLine>) => void
  onClick: () => void
}

function LyricBlock({
  line,
  isActive,
  isFocused,
  pxPerSec,
  duration,
  onUpdate,
  onClick,
}: BlockProps) {
  const blockW = Math.max(
    MIN_BLOCK_PX,
    (line.endTime - line.startTime) * pxPerSec
  )

  function startDrag(e: React.MouseEvent, type: "body" | "left" | "right") {
    e.stopPropagation()
    const startX = e.clientX
    const os = line.startTime
    const oe = line.endTime
    const dur = oe - os

    function move(ev: MouseEvent) {
      const d = (ev.clientX - startX) / pxPerSec
      if (type === "body") {
        const ns = snap(Math.max(0, Math.min(duration - dur, os + d)))
        onUpdate({ startTime: ns, endTime: snap(ns + dur) })
      } else if (type === "left") {
        onUpdate({
          startTime: snap(Math.max(0, Math.min(oe - MIN_BLOCK_DUR, os + d))),
        })
      } else {
        onUpdate({
          endTime: snap(
            Math.min(duration, Math.max(os + MIN_BLOCK_DUR, oe + d))
          ),
        })
      }
    }

    function up() {
      document.body.style.cursor = ""
      document.body.style.userSelect = ""
      window.removeEventListener("mousemove", move)
      window.removeEventListener("mouseup", up)
    }

    document.body.style.cursor = type === "body" ? "grabbing" : "col-resize"
    document.body.style.userSelect = "none"
    window.addEventListener("mousemove", move)
    window.addEventListener("mouseup", up)
  }

  return (
    <div
      style={{
        position: "absolute",
        left: line.startTime * pxPerSec,
        width: blockW,
        top: 10,
        bottom: 10,
      }}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={`flex items-stretch overflow-hidden rounded border text-[11px] font-medium transition-colors ${
        isActive
          ? "border-amber/70 bg-amber/15 text-amber shadow-[0_0_0_1px_theme(colors.amber.DEFAULT/20%)]"
          : isFocused
            ? "border-white/30 bg-sky-500/15 text-sky-100"
            : "border-sky-500/25 bg-sky-500/10 text-sky-300/80 hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-sky-200"
      }`}
    >
      {/* Left resize handle */}
      <div
        onMouseDown={(e) => startDrag(e, "left")}
        className="w-1.5 shrink-0 cursor-col-resize bg-current opacity-20 transition-opacity hover:opacity-50"
      />

      {/* Draggable body */}
      <div
        onMouseDown={(e) => startDrag(e, "body")}
        className="flex min-w-0 flex-1 cursor-grab items-center px-1.5 active:cursor-grabbing"
      >
        <span className="truncate leading-none">{line.text || "…"}</span>
      </div>

      {/* Right resize handle */}
      <div
        onMouseDown={(e) => startDrag(e, "right")}
        className="w-1.5 shrink-0 cursor-col-resize bg-current opacity-20 transition-opacity hover:opacity-50"
      />
    </div>
  )
}

// ── Timeline ─────────────────────────────────────────────────────────────────

interface LyricsTimelineProps {
  lyrics: LyricLine[]
  duration: number
  relativeTime: number
  isPlaying: boolean
  activeLineId: string | null
  focusedLineId: string | null
  onSeek: (t: number) => void
  onBlockClick: (id: string) => void
  onUpdate: (id: string, changes: Partial<LyricLine>) => void
}

export function LyricsTimeline({
  lyrics,
  duration,
  relativeTime,
  isPlaying,
  activeLineId,
  focusedLineId,
  onSeek,
  onBlockClick,
  onUpdate,
}: LyricsTimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const [containerW, setContainerW] = useState(0)
  const [zoom, setZoom] = useState(8)

  const clampZoom = (z: number) => Math.max(1, Math.min(64, z))

  // Measure container width
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setContainerW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Pinch-to-zoom via trackpad (ctrl+wheel)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    function onWheel(e: WheelEvent) {
      if (!e.ctrlKey) return
      e.preventDefault()
      const factor = Math.pow(1.001, -e.deltaY)
      setZoom((z) => clampZoom(z * factor))
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [])

  const fitPxPerSec = containerW > 0 && duration > 0 ? containerW / duration : 1
  const pxPerSec = fitPxPerSec * zoom
  const totalW = Math.max(containerW, duration * pxPerSec)

  // Scroll to keep playhead in view while playing
  useEffect(() => {
    if (!isPlaying || !scrollRef.current) return
    const px = relativeTime * pxPerSec
    const { scrollLeft, clientWidth } = scrollRef.current
    if (px > scrollLeft + clientWidth - 80 || px < scrollLeft) {
      scrollRef.current.scrollLeft = Math.max(0, px - clientWidth * 0.15)
    }
  }, [relativeTime, isPlaying, pxPerSec])

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!innerRef.current) return
    const rect = innerRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    onSeek(Math.max(0, Math.min(duration, x / pxPerSec)))
  }

  const interval = rulerInterval(pxPerSec)
  const ticks: number[] = []
  for (let t = 0; t <= duration; t += interval) ticks.push(t)
  if (ticks[ticks.length - 1] !== duration) ticks.push(duration)

  const playheadX = relativeTime * pxPerSec

  return (
    <div className="flex h-full flex-col bg-[#0c0c0e]">
      {/* Toolbar */}
      <div className="flex shrink-0 items-center justify-between border-b border-border/60 bg-surface-1 px-4 py-1.5">
        <span className="text-[11px] text-muted-foreground/60">
          Drag to move · handles to resize · click to seek
        </span>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setZoom(1)}
            className={`rounded px-2 py-0.5 text-[11px] transition-colors ${
              zoom === 1
                ? "bg-surface-3 text-foreground"
                : "text-muted-foreground hover:bg-surface-2 hover:text-foreground"
            }`}
          >
            Fit
          </button>
          <div className="mx-1 h-3 w-px bg-border/40" />
          <button
            onClick={() => setZoom((z) => clampZoom(z / 2))}
            disabled={zoom <= 1}
            className="flex h-6 w-6 items-center justify-center rounded text-sm text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
          >
            −
          </button>
          <span className="w-12 text-center text-[11px] tabular-nums text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => clampZoom(z * 2))}
            disabled={zoom >= 64}
            className="flex h-6 w-6 items-center justify-center rounded text-sm text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
          >
            +
          </button>
        </div>
      </div>

      {/* Scrollable content */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden"
      >
        <div
          ref={innerRef}
          onClick={handleClick}
          className="relative h-full select-none"
          style={{ width: totalW, minWidth: "100%" }}
        >
          {/* Ruler */}
          <div
            className="absolute inset-x-0 top-0 border-b border-border/50 bg-[#111114]"
            style={{ height: RULER_H }}
          >
            {ticks.map((t, i) => (
              <div
                key={i}
                className="absolute top-0 bottom-0 flex flex-col justify-end"
                style={{ left: t * pxPerSec }}
              >
                <div className="h-1.5 w-px bg-border/60" />
                {i < ticks.length - 1 && (
                  <span className="absolute bottom-2 left-1.5 font-mono text-[10px] text-muted-foreground/40 tabular-nums">
                    {fmtRuler(t)}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Track */}
          <div className="absolute inset-x-0 bottom-0" style={{ top: RULER_H }}>
            {/* Grid lines */}
            {ticks.map((t, i) => (
              <div
                key={i}
                className="absolute inset-y-0 w-px bg-white/[0.03]"
                style={{ left: t * pxPerSec }}
              />
            ))}

            {/* Lyric blocks */}
            {lyrics.map((line) => (
              <LyricBlock
                key={line.id}
                line={line}
                isActive={activeLineId === line.id}
                isFocused={focusedLineId === line.id}
                pxPerSec={pxPerSec}
                duration={duration}
                onUpdate={(c) => onUpdate(line.id, c)}
                onClick={() => onBlockClick(line.id)}
              />
            ))}
          </div>

          {/* Playhead */}
          <div
            className="pointer-events-none absolute inset-y-0 z-20"
            style={{ left: playheadX }}
          >
            <div className="absolute -top-px left-1/2 h-3 w-2 -translate-x-1/2 rounded-b-sm bg-amber" />
            <div className="absolute top-3 bottom-0 w-px -translate-x-px bg-amber/50" />
          </div>
        </div>
      </div>
    </div>
  )
}
