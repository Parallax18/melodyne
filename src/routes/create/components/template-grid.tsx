import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"

import type { TemplateId } from "@/lib/types"
import { useProjectStore } from "@/store/use-project-store"
import { cn } from "@/lib/utils"
import { TemplateCard } from "./template-card"
import { StyleControls } from "./style-controls"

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
  const { template, setTemplate } = useProjectStore()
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
    </div>
  )
}
