import { useState } from "react"
import { motion, AnimatePresence } from "motion/react"

import { searchPhotos, hasUnsplashKey } from "@/lib/unsplash"
import type { UnsplashPhoto } from "@/lib/types"
import { useProjectStore } from "@/store/use-project-store"
import { cn } from "@/lib/utils"

export function UnsplashPicker() {
  const { updateTemplateConfig, templateConfig } = useProjectStore()
  const [query, setQuery] = useState("")
  const [photos, setPhotos] = useState<UnsplashPhoto[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedUrl = templateConfig.imageUrl as string | undefined

  async function search() {
    if (!query.trim()) return
    setLoading(true)
    setError(null)
    try {
      const results = await searchPhotos(query)
      setPhotos(results)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed")
    } finally {
      setLoading(false)
    }
  }

  if (!hasUnsplashKey()) {
    return (
      <div className="rounded-lg border border-coral/30 bg-coral/10 p-3">
        <p className="text-xs text-coral">
          Add <code className="font-mono">VITE_UNSPLASH_ACCESS_KEY</code> to{" "}
          <code className="font-mono">.env.local</code> to enable photo backgrounds.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">Photo Background (Unsplash)</p>

      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
          placeholder="Search photos…"
          className="flex-1 rounded-lg border border-border bg-surface-3 px-3 py-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/50 focus:border-amber/60"
        />
        <button
          onClick={search}
          disabled={loading || !query.trim()}
          className="rounded-lg bg-amber px-3 py-1.5 text-sm font-medium text-background transition-all hover:brightness-110 disabled:opacity-40"
        >
          {loading ? "…" : "Search"}
        </button>
      </div>

      {error && <p className="text-xs text-coral">{error}</p>}

      <AnimatePresence>
        {photos.length > 0 && (
          <motion.div
            className="grid grid-cols-3 gap-1.5"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            {photos.map((photo) => (
              <button
                key={photo.id}
                onClick={() =>
                  updateTemplateConfig({ imageUrl: photo.urls.regular })
                }
                className={cn(
                  "relative overflow-hidden rounded-lg aspect-[9/16] transition-all",
                  selectedUrl === photo.urls.regular
                    ? "ring-2 ring-amber ring-offset-1 ring-offset-surface-2"
                    : "opacity-80 hover:opacity-100",
                )}
              >
                <img
                  src={photo.urls.small}
                  alt={photo.alt_description ?? "Photo"}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
