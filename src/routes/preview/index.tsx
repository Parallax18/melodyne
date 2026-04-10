import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Player } from "@remotion/player"
import { motion, AnimatePresence } from "motion/react"

import { useProjectStore } from "@/store/use-project-store"
import { LyricVideo } from "@/remotion/compositions/lyric-video"
import type { LyricVideoProps } from "@/remotion/compositions/lyric-video"
import { exportToWebM } from "@/lib/canvas-export"

const RESOLUTION_DIMS: Record<string, [number, number]> = {
  "1080x1920": [1080, 1920],
  "1080x1080": [1080, 1080],
  "1920x1080": [1920, 1080],
}

const FPS = 30

export default function PreviewPage() {
  const navigate = useNavigate()
  const store = useProjectStore()
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)

  const dims = RESOLUTION_DIMS[store.resolution] ?? [1080, 1920]
  const compositionWidth = dims[0]!
  const compositionHeight = dims[1]!

  const trimmedDuration = store.trimEnd - store.trimStart
  const durationInFrames = Math.max(1, Math.ceil((trimmedDuration || 30) * FPS))

  const inputProps: LyricVideoProps = {
    audioUrl: store.audioUrl,
    trimStart: store.trimStart,
    lyrics: store.lyrics,
    displayMode: store.displayMode,
    fontFamily: store.fontFamily,
    fontSize: store.fontSize,
    fontColor: store.fontColor,
    textAlign: store.textAlign,
    textX: store.textX,
    textY: store.textY,
    template: store.template,
    templateConfig: store.templateConfig,
  }

  const maxPlayerHeight = 640
  const maxPlayerWidth = 480
  const aspect = compositionWidth / compositionHeight
  const playerHeight = Math.min(maxPlayerHeight, maxPlayerWidth / aspect)
  const playerWidth = playerHeight * aspect

  async function handleExport() {
    setExporting(true)
    setProgress(0)
    setDone(false)

    try {
      await exportToWebM({
        compositionWidth,
        compositionHeight,
        durationInFrames,
        fps: FPS,
        audioUrl: store.audioUrl,
        trimStart: store.trimStart,
        lyrics: store.lyrics,
        displayMode: store.displayMode,
        fontFamily: store.fontFamily,
        fontSize: store.fontSize,
        fontColor: store.fontColor,
        textAlign: store.textAlign,
        textX: store.textX,
        textY: store.textY,
        template: store.template,
        templateConfig: store.templateConfig,
        onProgress: setProgress,
      })
      setDone(true)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="flex min-h-svh overflow-hidden bg-background">
      {/* Player area */}
      <div className="flex flex-1 items-center justify-center bg-[#050505] p-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          style={{ width: playerWidth, height: playerHeight }}
          className="overflow-hidden rounded-2xl shadow-2xl"
        >
          <Player
            component={
              LyricVideo as unknown as React.ComponentType<
                Record<string, unknown>
              >
            }
            compositionWidth={compositionWidth}
            compositionHeight={compositionHeight}
            durationInFrames={durationInFrames}
            fps={FPS}
            inputProps={inputProps}
            style={{ width: playerWidth, height: playerHeight }}
            controls
            loop
          />
        </motion.div>
      </div>

      {/* Right sidebar */}
      <motion.aside
        className="flex w-80 shrink-0 flex-col gap-6 border-l border-border bg-surface-1 p-6"
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          type: "spring",
          stiffness: 300,
          damping: 30,
          delay: 0.15,
        }}
      >
        <div>
          <p className="text-xs font-semibold tracking-[0.25em] text-amber uppercase">
            Melodyne
          </p>
          <h2 className="mt-2 font-heading text-xl font-semibold">
            Ready to export
          </h2>
        </div>

        {/* Summary */}
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-2 p-4">
          <SummaryRow
            label="Template"
            value={store.template.replace(/-/g, " ")}
          />
          <SummaryRow
            label="Resolution"
            value={store.resolution.replace("x", " × ")}
          />
          <SummaryRow label="Display" value={store.displayMode} />
          <SummaryRow label="Font" value={store.fontFamily} />
          <SummaryRow label="Lines" value={`${store.lyrics.length} lyrics`} />
          <SummaryRow
            label="Duration"
            value={`${(trimmedDuration || 0).toFixed(1)}s`}
          />
        </div>

        {/* Export button */}
        <div className="flex flex-col gap-3">
          <div className="relative overflow-hidden rounded-xl">
            <motion.button
              onClick={handleExport}
              disabled={exporting}
              className="relative w-full overflow-hidden rounded-xl bg-amber py-3 text-sm font-semibold text-background transition-all hover:brightness-110 disabled:cursor-not-allowed"
              whileHover={!exporting ? { scale: 1.02 } : {}}
              whileTap={!exporting ? { scale: 0.98 } : {}}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              {/* Progress fill */}
              <AnimatePresence>
                {exporting && (
                  <motion.div
                    className="absolute inset-0 origin-left bg-amber/30"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: progress }}
                    transition={{ ease: "linear", duration: 0.1 }}
                  />
                )}
              </AnimatePresence>

              <span className="relative z-10">
                {done
                  ? "Downloaded ✓"
                  : exporting
                    ? `Rendering… ${Math.round(progress * 100)}%`
                    : "Export Video ↓"}
              </span>
            </motion.button>
          </div>

          {/* Export note */}
          <AnimatePresence>
            {exporting && (
              <motion.p
                className="text-center text-xs text-muted-foreground"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                Rendering {durationInFrames} frames at {FPS}fps — this takes as
                long as the video.
              </motion.p>
            )}
          </AnimatePresence>

          {done && (
            <motion.p
              className="text-center text-xs text-amber"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
            >
              Saved as .webm — plays in Chrome, Firefox, Edge, and VLC.
            </motion.p>
          )}

          <button
            onClick={() => navigate("/create")}
            disabled={exporting}
            className="w-full rounded-xl border border-border py-2.5 text-sm text-muted-foreground transition-all hover:border-border/60 hover:text-foreground disabled:opacity-40"
          >
            ← Re-edit
          </button>

          <button
            onClick={() => navigate("/")}
            disabled={exporting}
            className="w-full text-center text-xs text-muted-foreground/60 hover:text-muted-foreground disabled:opacity-40"
          >
            Start over
          </button>
        </div>
      </motion.aside>
    </div>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-muted-foreground capitalize">{label}</span>
      <span className="text-xs font-medium text-foreground capitalize">
        {value}
      </span>
    </div>
  )
}
