import { useRef, useState } from "react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"
import { useProjectStore } from "@/store/use-project-store"

const ACCEPTED = [".mp3", ".wav", ".m4a", ".aac", ".ogg"]
const ACCEPTED_MIME = [
  "audio/mpeg",
  "audio/wav",
  "audio/mp4",
  "audio/aac",
  "audio/ogg",
]

export function AudioUploader() {
  const { setAudio, audioFile } = useProjectStore()
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function handleFile(file: File) {
    if (!ACCEPTED_MIME.some((m) => file.type.startsWith(m.split("/")[0]!)) && file.size === 0)
      return
    setAudio(file)
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <div className="flex h-full flex-col gap-6">
      <div>
        <h2 className="font-heading text-2xl font-semibold">Upload Audio</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Supports MP3, WAV, M4A, AAC, OGG
        </p>
      </div>

      {/* Drop zone */}
      <motion.button
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative flex flex-1 flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed transition-all",
          isDragging
            ? "border-amber bg-amber/5"
            : audioFile
              ? "border-amber/40 bg-surface-2"
              : "border-border bg-surface-2 hover:border-amber/40 hover:bg-surface-3",
        )}
        whileHover={{ scale: 1.005 }}
        whileTap={{ scale: 0.998 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      >
        {/* Animated dashed border glow when dragging */}
        {isDragging && (
          <motion.div
            className="absolute inset-0 rounded-2xl"
            style={{
              boxShadow: "0 0 0 1px rgba(232,184,75,0.4), 0 0 40px rgba(232,184,75,0.1)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          />
        )}

        {audioFile ? (
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber/10">
              <svg
                className="h-6 w-6 text-amber"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
                />
              </svg>
            </div>
            <p className="font-medium text-foreground">{audioFile.name}</p>
            <p className="text-xs text-muted-foreground">
              {(audioFile.size / 1024 / 1024).toFixed(2)} MB · Click to replace
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-border bg-surface-3">
              <svg
                className="h-7 w-7 text-muted-foreground"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-foreground">
                Drop audio here or{" "}
                <span className="text-amber">browse files</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {ACCEPTED.join(", ")}
              </p>
            </div>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          className="hidden"
          onChange={onInputChange}
        />
      </motion.button>
    </div>
  )
}
