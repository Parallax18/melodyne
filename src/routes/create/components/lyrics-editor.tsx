import { useEffect, useRef, useState } from "react"

import { useProjectStore } from "@/store/use-project-store"
import { formatDuration } from "@/lib/audio-utils"
import { LyricsTimeline } from "./lyrics-timeline"
import { TranscribeButton } from "./transcribe-button"

export function LyricsEditor() {
  const {
    lyrics,
    audioUrl,
    audioDuration,
    trimStart,
    trimEnd,
    updateLyricLine,
  } = useProjectStore()

  const audioRef = useRef<HTMLAudioElement>(null)
  const rafRef = useRef<number | null>(null)
  const [relativeTime, setRelativeTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [focusedLineId, setFocusedLineId] = useState<string | null>(null)
  const editInputRef = useRef<HTMLInputElement>(null)

  const effectiveStart = trimStart
  const effectiveEnd = trimEnd > trimStart ? trimEnd : audioDuration
  const effectiveDuration = Math.max(0, effectiveEnd - effectiveStart)

  const activeLineId =
    lyrics.find(
      (l) => relativeTime >= l.startTime && relativeTime < l.endTime,
    )?.id ?? null

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    function tick() {
      if (!audio || audio.paused) return
      const t = audio.currentTime - effectiveStart
      setRelativeTime(Math.max(0, t))
      if (effectiveEnd > 0 && audio.currentTime >= effectiveEnd) {
        audio.pause()
        audio.currentTime = effectiveStart
        setRelativeTime(0)
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }

    function onPlay() {
      setIsPlaying(true)
      rafRef.current = requestAnimationFrame(tick)
    }
    function onPause() {
      setIsPlaying(false)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
    function onEnded() {
      setIsPlaying(false)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      setRelativeTime(0)
    }

    audio.addEventListener("play", onPlay)
    audio.addEventListener("pause", onPause)
    audio.addEventListener("ended", onEnded)
    return () => {
      audio.removeEventListener("play", onPlay)
      audio.removeEventListener("pause", onPause)
      audio.removeEventListener("ended", onEnded)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [effectiveStart, effectiveEnd])

  // Spacebar play/pause — skip if focus is inside a text field
  const togglePlayRef = useRef<() => void>(() => {})
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code !== "Space") return
      const tag = (e.target as HTMLElement).tagName
      if (tag === "INPUT" || tag === "TEXTAREA") return
      e.preventDefault()
      togglePlayRef.current()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  function togglePlay() {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      if (
        audio.currentTime < effectiveStart ||
        audio.currentTime >= effectiveEnd
      ) {
        audio.currentTime = effectiveStart
      }
      audio.play()
    } else {
      audio.pause()
    }
  }

  // Keep ref in sync so the keydown closure always calls the latest version
  useEffect(() => { togglePlayRef.current = togglePlay })

  function seekTo(t: number) {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = effectiveStart + t
    setRelativeTime(t)
  }

  function handleBlockClick(id: string) {
    setFocusedLineId(id)
    setTimeout(() => editInputRef.current?.focus(), 0)
  }

  function seekBar(e: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current
    if (!audio || effectiveDuration <= 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    seekTo(pct * effectiveDuration)
  }

  const progress =
    effectiveDuration > 0 ? Math.min(1, relativeTime / effectiveDuration) : 0

  const hasLyrics = lyrics.length > 0

  return (
    <div className="flex h-full flex-col">
      {audioUrl && (
        <audio ref={audioRef} src={audioUrl} preload="metadata" />
      )}

      {/* Header + transcribe */}
      <div className="shrink-0 space-y-4 px-8 pt-8 pb-5">
        <div>
          <h2 className="font-heading text-2xl font-semibold">Lyrics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Transcribe your audio, then drag blocks on the timeline to fine-tune sync
          </p>
        </div>
        <TranscribeButton />
      </div>

      {/* Empty state */}
      {!hasLyrics && (
        <div className="flex flex-1 items-center justify-center">
          <p className="text-sm text-muted-foreground/50">
            Transcribe above to see lyrics on the timeline
          </p>
        </div>
      )}

      {/* Playback + timeline */}
      {hasLyrics && audioUrl && (
        <>
          {/* Playback bar */}
          <div className="shrink-0 px-8 pb-4">
            <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2">
              <button
                onClick={togglePlay}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-foreground transition-colors hover:bg-amber/20 hover:text-amber"
              >
                {isPlaying ? (
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="5" y="4" width="4" height="16" rx="1" />
                    <rect x="15" y="4" width="4" height="16" rx="1" />
                  </svg>
                ) : (
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5.14v13.72L19 12 8 5.14z" />
                  </svg>
                )}
              </button>

              <span className="w-9 font-mono text-xs tabular-nums text-muted-foreground">
                {formatDuration(relativeTime)}
              </span>

              <div
                className="relative h-1.5 flex-1 cursor-pointer rounded-full bg-surface-3"
                onClick={seekBar}
              >
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-amber transition-[width] duration-75"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>

              <span className="w-9 text-right font-mono text-xs tabular-nums text-muted-foreground">
                {formatDuration(effectiveDuration)}
              </span>
            </div>
          </div>

          {/* Timeline */}
          <div className="mx-8 h-[140px] shrink-0 overflow-hidden rounded-xl border border-border">
            <LyricsTimeline
              lyrics={lyrics}
              duration={effectiveDuration}
              relativeTime={relativeTime}
              isPlaying={isPlaying}
              activeLineId={activeLineId}
              focusedLineId={focusedLineId}
              onSeek={seekTo}
              onBlockClick={handleBlockClick}
              onUpdate={(id, changes) => updateLyricLine(id, changes)}
            />
          </div>

          {/* Line editor — always visible, follows playhead unless a block is clicked */}
          {(() => {
            const displayId = focusedLineId ?? activeLineId
            const line = lyrics.find((l) => l.id === displayId)
            const idx = lyrics.findIndex((l) => l.id === displayId)
            const isPinned = focusedLineId !== null

            return (
              <div className="mx-8 mb-8 mt-3 shrink-0">
                <div
                  className={`flex items-center gap-3 rounded-xl border bg-surface-2 px-4 py-2.5 transition-colors ${
                    isPinned ? "border-white/20" : "border-border"
                  }`}
                >
                  <span className="w-5 shrink-0 text-center text-xs tabular-nums text-muted-foreground/40">
                    {idx >= 0 ? idx + 1 : "–"}
                  </span>

                  <input
                    ref={editInputRef}
                    type="text"
                    value={line?.text ?? ""}
                    onChange={(e) => {
                      // Lock to this line the moment the user starts typing
                      const id = displayId
                      if (id) {
                        if (!focusedLineId) setFocusedLineId(id)
                        updateLyricLine(id, { text: e.target.value })
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setFocusedLineId(null)
                      if (e.key === "Enter" && idx >= 0) {
                        const next = lyrics[idx + 1]
                        if (next) handleBlockClick(next.id)
                      }
                    }}
                    placeholder={isPlaying ? "…" : "Click a block or play to edit"}
                    disabled={!displayId}
                    className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/30 disabled:cursor-default"
                  />

                  {isPinned && (
                    <button
                      onClick={() => setFocusedLineId(null)}
                      title="Follow playhead"
                      className="shrink-0 text-muted-foreground/40 transition-colors hover:text-foreground"
                    >
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            )
          })()}
        </>
      )}
    </div>
  )
}
