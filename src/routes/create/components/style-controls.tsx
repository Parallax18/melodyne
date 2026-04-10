import { HexColorPicker } from "react-colorful"
import { useState } from "react"
import { motion, AnimatePresence } from "motion/react"

import { useProjectStore } from "@/store/use-project-store"
import { cn } from "@/lib/utils"
import type { TextAlign } from "@/lib/types"
import { UnsplashPicker } from "./unsplash-picker"

const FONT_FAMILIES = [
  "Syne",
  "Playfair Display",
  "Space Mono",
  "DM Serif Display",
  "Inter",
  "Bebas Neue",
]

const COLOR_PRESETS = ["#ffffff", "#f5f0e8", "#e8b84b", "#f4c2c2"]

const TEXT_ALIGNS: { value: TextAlign; label: string }[] = [
  { value: "left", label: "←" },
  { value: "center", label: "↔" },
  { value: "right", label: "→" },
]

export function StyleControls() {
  const {
    fontFamily,
    fontSize,
    fontColor,
    textAlign,
    template,
    templateConfig,
    setStyle,
    updateTemplateConfig,
  } = useProjectStore()

  const [showColorPicker, setShowColorPicker] = useState(false)

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface-2 p-4">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Style Controls
      </p>

      {/* Template-specific config */}
      {template === "solid-color" && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">Background Color</p>
          <input
            type="color"
            value={(templateConfig.bgColor as string) ?? "#1a3a5c"}
            onChange={(e) => updateTemplateConfig({ bgColor: e.target.value })}
            className="h-8 w-full cursor-pointer rounded border border-border bg-transparent"
          />
        </div>
      )}

      {template === "gradient" && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">Gradient Colors</p>
          <div className="flex gap-2">
            <input
              type="color"
              value={(templateConfig.gradFrom as string) ?? "#1a0a2e"}
              onChange={(e) =>
                updateTemplateConfig({ gradFrom: e.target.value })
              }
              className="h-8 flex-1 cursor-pointer rounded border border-border bg-transparent"
            />
            <input
              type="color"
              value={(templateConfig.gradTo as string) ?? "#0d1f4a"}
              onChange={(e) => updateTemplateConfig({ gradTo: e.target.value })}
              className="h-8 flex-1 cursor-pointer rounded border border-border bg-transparent"
            />
          </div>
        </div>
      )}

      {template === "image-bg" && <UnsplashPicker />}

      {/* Font family */}
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground">Font</p>
        <select
          value={fontFamily}
          onChange={(e) => setStyle({ fontFamily: e.target.value })}
          className="rounded-lg border border-border bg-surface-3 px-3 py-2 text-sm text-foreground outline-none focus:border-amber/60"
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>

      {/* Font size */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Font Size</p>
          <span className="font-mono text-xs text-amber">{fontSize}px</span>
        </div>
        <input
          type="range"
          min={16}
          max={72}
          value={fontSize}
          onChange={(e) => setStyle({ fontSize: parseInt(e.target.value) })}
          className="w-full accent-amber"
        />
      </div>

      {/* Font color */}
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground">Text Color</p>
        <div className="flex items-center gap-2">
          {COLOR_PRESETS.map((c) => (
            <button
              key={c}
              onClick={() => setStyle({ fontColor: c })}
              className={cn(
                "h-6 w-6 rounded-full border-2 transition-all",
                fontColor === c ? "border-amber scale-110" : "border-border",
              )}
              style={{ background: c }}
            />
          ))}
          <button
            onClick={() => setShowColorPicker((v) => !v)}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-border bg-surface-3 px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <div
              className="h-3.5 w-3.5 rounded-full border border-border"
              style={{ background: fontColor }}
            />
            Custom
          </button>
        </div>

        <AnimatePresence>
          {showColorPicker && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <HexColorPicker
                color={fontColor}
                onChange={(c) => setStyle({ fontColor: c })}
                style={{ width: "100%" }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Text alignment */}
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground">Alignment</p>
        <div className="flex gap-1">
          {TEXT_ALIGNS.map((a) => (
            <button
              key={a.value}
              onClick={() => setStyle({ textAlign: a.value })}
              className={cn(
                "flex-1 rounded-lg py-1.5 text-sm transition-all",
                textAlign === a.value
                  ? "bg-amber text-background font-semibold"
                  : "bg-surface-3 text-muted-foreground hover:text-foreground",
              )}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
