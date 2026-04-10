import { useEffect, useRef, useState } from "react"
import WaveSurfer from "wavesurfer.js"
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js"
import { motion } from "motion/react"

import { useProjectStore } from "@/store/use-project-store"
import { formatDuration } from "@/lib/audio-utils"
import { cn } from "@/lib/utils"

export function WaveformTrimmer() {
  const {
    audioUrl,
    audioFile,
    audioDuration,
    trimStart,
    trimEnd,
    setAudioDuration,
    setTrim,
  } = useProjectStore()

  const containerRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WaveSurfer | null>(null)
  const regionsPluginRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!containerRef.current || !audioUrl) return

    const regionsPlugin = RegionsPlugin.create()
    regionsPluginRef.current = regionsPlugin

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: "rgba(232,184,75,0.25)",
      progressColor: "rgba(232,184,75,0.7)",
      cursorColor: "#e8b84b",
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      height: 80,
      url: audioUrl,
      plugins: [regionsPlugin],
    })

    wsRef.current = ws

    ws.on("ready", (duration) => {
      setIsLoading(false)
      setAudioDuration(duration)

      regionsPlugin.addRegion({
        start: 0,
        end: duration,
        color: "rgba(232,184,75,0.1)",
        drag: true,
        resize: true,
      })

      setTrim(0, duration)
    })

    ws.on("play", () => setIsPlaying(true))
    ws.on("pause", () => setIsPlaying(false))
    ws.on("finish", () => setIsPlaying(false))

    regionsPlugin.on("region-updated", (region) => {
      setTrim(region.start, region.end)
    })

    return () => {
      ws.destroy()
    }
    // setAudioDuration and setTrim are stable Zustand actions — safe to omit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioUrl])

  function togglePlay() {
    wsRef.current?.playPause()
  }

  const trimmedDuration = trimEnd - trimStart

  return (
    <div className="flex flex-col gap-5">
      {/* File info */}
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium text-foreground">{audioFile?.name}</p>
          <p className="text-xs text-muted-foreground">
            Total: {formatDuration(audioDuration)} · Trimmed:{" "}
            <span className="text-amber">{formatDuration(trimmedDuration)}</span>
          </p>
        </div>

        {/* Play/pause */}
        <motion.button
          onClick={togglePlay}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-amber text-background transition-all hover:brightness-110"
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          {isPlaying ? (
            <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 4h4v16H6zm8 0h4v16h-4z" />
            </svg>
          ) : (
            <svg
              className="h-4 w-4 translate-x-0.5"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </motion.button>
      </div>

      {/* Waveform */}
      <div className="relative rounded-xl bg-surface-2 p-4">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-amber" />
          </div>
        )}
        <div
          ref={containerRef}
          className={cn("w-full", isLoading && "opacity-0")}
        />
        <p className="mt-2 text-center text-xs text-muted-foreground/60">
          Drag the region handles to set trim points
        </p>
      </div>

      {/* Trim timestamps */}
      <div className="flex items-center justify-between rounded-lg border border-border bg-surface-2 px-4 py-2.5">
        <div className="text-center">
          <p className="text-xs text-muted-foreground">Start</p>
          <p className="font-mono text-sm text-foreground">
            {formatDuration(trimStart)}
          </p>
        </div>
        <div className="h-px flex-1 mx-4 bg-border" />
        <div className="text-center">
          <p className="text-xs text-muted-foreground">End</p>
          <p className="font-mono text-sm text-foreground">
            {formatDuration(trimEnd)}
          </p>
        </div>
      </div>
    </div>
  )
}
