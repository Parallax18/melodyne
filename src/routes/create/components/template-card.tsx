import { motion } from "motion/react"

import type { TemplateId } from "@/lib/types"
import { cn } from "@/lib/utils"

interface TemplateCardProps {
  id: TemplateId
  label: string
  tags: string[]
  isSelected: boolean
  onSelect: () => void
}

const PREVIEW_STYLE: Record<TemplateId, React.CSSProperties> = {
  "solid-dark": {
    background: "#0a0a0a",
    color: "#f0ede8",
  },
  "solid-color": {
    background: "#1a3a5c",
    color: "#ffffff",
  },
  gradient: {
    background: "linear-gradient(135deg, #1a0a2e, #0d1f4a)",
    color: "#ffffff",
  },
  "image-bg": {
    background:
      "linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.7)), url('https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=200') center/cover",
    color: "#ffffff",
  },
  "stickman-melancholy": {
    background: "#0d0d1a",
    color: "#c8c0e8",
  },
}

const PREVIEW_TEXT: Record<TemplateId, string> = {
  "solid-dark": "Pure black",
  "solid-color": "Your color",
  gradient: "Gradient",
  "image-bg": "Photo bg",
  "stickman-melancholy": "Stickman",
}

export function TemplateCard({
  id,
  label,
  tags,
  isSelected,
  onSelect,
}: TemplateCardProps) {
  return (
    <motion.button
      onClick={onSelect}
      className={cn(
        "group relative flex w-full flex-col overflow-hidden rounded-xl border text-left transition-all",
        isSelected
          ? "border-amber/60 shadow-[0_0_0_1px_rgba(232,184,75,0.3)]"
          : "border-border hover:border-border/60"
      )}
      whileHover={{ scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      {/* Mini preview */}
      <div
        className="flex h-24 items-center justify-center text-sm font-medium"
        style={PREVIEW_STYLE[id]}
      >
        <span className="font-heading text-base opacity-80">
          {PREVIEW_TEXT[id]}
        </span>
        {/*{id === "stickman-melancholy" && <StickmanPreview />}*/}
      </div>

      {/* Info */}
      <div className="bg-surface-2 px-3 py-2">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Selected indicator */}
      {isSelected && (
        <motion.div
          layoutId="template-selected"
          className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-amber"
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          <svg
            className="h-3 w-3 text-background"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={3}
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
}
