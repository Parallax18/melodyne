import { motion } from "motion/react"

import type { VideoResolution } from "@/lib/types"
import { useProjectStore } from "@/store/use-project-store"
import { cn } from "@/lib/utils"

const RESOLUTIONS: {
  id: VideoResolution
  label: string
  dims: string
  platforms: string
  aspect: string
  width: number
  height: number
}[] = [
  {
    id: "1080x1920",
    label: "Vertical",
    dims: "1080 × 1920",
    platforms: "TikTok · Reels · Shorts",
    aspect: "9:16",
    width: 9,
    height: 16,
  },
  {
    id: "1080x1080",
    label: "Square",
    dims: "1080 × 1080",
    platforms: "Instagram Post",
    aspect: "1:1",
    width: 1,
    height: 1,
  },
  {
    id: "1920x1080",
    label: "Horizontal",
    dims: "1920 × 1080",
    platforms: "YouTube · Desktop",
    aspect: "16:9",
    width: 16,
    height: 9,
  },
]

export function ResolutionPicker() {
  const { resolution, setResolution } = useProjectStore()

  return (
    <div className="flex h-full flex-col gap-6">
      <div>
        <h2 className="font-heading text-2xl font-semibold">Resolution</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose the output format for your video
        </p>
      </div>

      <div className="flex flex-1 flex-col gap-4">
        {RESOLUTIONS.map((r) => {
          const isSelected = resolution === r.id
          // Normalize visual size so the tallest card fits well
          const maxDim = 80
          const scale = maxDim / Math.max(r.width, r.height)
          const visW = r.width * scale
          const visH = r.height * scale

          return (
            <motion.button
              key={r.id}
              onClick={() => setResolution(r.id)}
              className={cn(
                "flex items-center gap-5 rounded-2xl border p-5 text-left transition-all",
                isSelected
                  ? "border-amber/60 bg-amber/5 shadow-[0_0_0_1px_rgba(232,184,75,0.2)]"
                  : "border-border bg-surface-2 hover:border-border/60",
              )}
              whileHover={{ x: 4 }}
              whileTap={{ scale: 0.99 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              {/* Aspect ratio visual */}
              <div className="flex h-20 w-20 shrink-0 items-center justify-center">
                <motion.div
                  className={cn(
                    "rounded border-2 transition-colors",
                    isSelected ? "border-amber bg-amber/10" : "border-muted-foreground/40",
                  )}
                  style={{ width: visW, height: visH }}
                  animate={{
                    borderColor: isSelected
                      ? "rgba(232,184,75,0.8)"
                      : "rgba(122,122,114,0.4)",
                  }}
                />
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "font-heading text-xl font-semibold",
                      isSelected ? "text-amber" : "text-foreground",
                    )}
                  >
                    {r.aspect}
                  </span>
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-xs font-medium",
                      isSelected
                        ? "bg-amber/20 text-amber"
                        : "bg-surface-3 text-muted-foreground",
                    )}
                  >
                    {r.label}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-sm text-muted-foreground">
                  {r.dims}
                </p>
                <p className="mt-1 text-xs text-muted-foreground/70">
                  {r.platforms}
                </p>
              </div>

              {isSelected && (
                <motion.div
                  layoutId="resolution-check"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                >
                  <svg
                    className="h-3.5 w-3.5 text-background"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </motion.div>
              )}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
