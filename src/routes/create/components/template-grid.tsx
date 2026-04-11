import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"

import type { LyricDisplayMode, TemplateId } from "@/lib/types"
import { useProjectStore } from "@/store/use-project-store"
import { cn } from "@/lib/utils"
import { TemplateCard } from "./template-card"
import { StyleControls } from "./style-controls"

const DISPLAY_MODES: { id: LyricDisplayMode; label: string; desc: string }[] =
  [
    { id: "subtitle", label: "Subtitle", desc: "Lines fade in/out at bottom" },
    { id: "karaoke", label: "Karaoke", desc: "Word-by-word color fill" },
    { id: "stacked", label: "Stacked", desc: "Last 3 lines stack vertically" },
    { id: "fade", label: "Fade", desc: "Full-screen crossfade" },
  ]

const TEMPLATES: {
  id: TemplateId
  label: string
  tags: string[]
  category: string
}[] = [
  {
    id: "solid-dark",
    label: "Solid Dark",
    tags: ["minimal"],
    category: "Minimal",
  },
  {
    id: "solid-color",
    label: "Solid Color",
    tags: ["minimal", "color"],
    category: "Minimal",
  },
  {
    id: "gradient",
    label: "Gradient",
    tags: ["aesthetic", "color"],
    category: "Aesthetic",
  },
  {
    id: "image-bg",
    label: "Photo Background",
    tags: ["aesthetic", "energetic"],
    category: "Aesthetic",
  },
  {
    id: "stickman-melancholy",
    label: "Stickman",
    tags: ["melancholy", "animated"],
    category: "Melancholy",
  },
]

const FILTERS = ["All", "Minimal", "Aesthetic", "Melancholy", "Energetic"]

export function TemplateGrid() {
  const { template, setTemplate, displayMode, setDisplayMode } = useProjectStore()
  const [activeFilter, setActiveFilter] = useState("All")

  const filtered =
    activeFilter === "All"
      ? TEMPLATES
      : TEMPLATES.filter((t) => t.category === activeFilter)

  return (
    <div className="flex h-full flex-col gap-5">
      <div>
        <h2 className="font-heading text-2xl font-semibold">
          Template & Style
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick a visual style and customize it
        </p>
      </div>

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setActiveFilter(f)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-all",
              activeFilter === f
                ? "bg-amber text-background"
                : "border border-border bg-surface-2 text-muted-foreground hover:text-foreground"
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Template grid */}
      <div className="grid grid-cols-2 gap-3">
        <AnimatePresence mode="popLayout">
          {filtered.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <TemplateCard
                id={t.id}
                label={t.label}
                tags={t.tags}
                isSelected={template === t.id}
                onSelect={() => setTemplate(t.id)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Style controls */}
      <AnimatePresence>
        {template && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <StyleControls />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Display mode */}
      <div className="shrink-0">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Display Mode
        </p>
        <div className="grid grid-cols-2 gap-2">
          {DISPLAY_MODES.map((dm) => (
            <button
              key={dm.id}
              onClick={() => setDisplayMode(dm.id)}
              className={cn(
                "rounded-xl border p-3 text-left transition-all",
                displayMode === dm.id
                  ? "border-amber/60 bg-amber/10 text-foreground"
                  : "border-border bg-surface-2 text-muted-foreground hover:border-border/60 hover:text-foreground",
              )}
            >
              <p className="text-sm font-medium">{dm.label}</p>
              <p className="mt-0.5 text-xs opacity-70">{dm.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
