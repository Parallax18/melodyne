import { motion } from "motion/react"
import { cn } from "@/lib/utils"

const STEPS = [
  { label: "Audio", description: "Upload your track" },
  { label: "Lyrics", description: "Sync your words" },
  { label: "Style", description: "Pick a template" },
  { label: "Resolution", description: "Choose export size" },
]

interface StepSidebarProps {
  currentStep: number
  onStepClick: (index: number) => void
}

export function StepSidebar({ currentStep, onStepClick }: StepSidebarProps) {
  return (
    <aside className="flex w-64 shrink-0 flex-col gap-1 border-r border-border bg-surface-1 p-6">
      {/* Logo */}
      <div className="mb-8">
        <p className="text-xs font-semibold tracking-[0.25em] text-amber uppercase">
          Melodyne
        </p>
      </div>

      {STEPS.map((step, i) => {
        const isCompleted = i < currentStep
        const isActive = i === currentStep
        const isAccessible = i <= currentStep

        return (
          <button
            key={step.label}
            onClick={() => isAccessible && onStepClick(i)}
            disabled={!isAccessible}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-all",
              isActive && "bg-surface-3",
              !isActive && isAccessible && "hover:bg-surface-2",
              !isAccessible && "cursor-default opacity-40",
            )}
          >
            {/* Step number / check */}
            <div
              className={cn(
                "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all",
                isCompleted &&
                  "bg-amber text-background",
                isActive &&
                  "border-2 border-amber text-amber",
                !isActive && !isCompleted && "border border-border text-muted-foreground",
              )}
            >
              {isCompleted ? (
                <svg
                  className="h-3.5 w-3.5"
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
              ) : (
                <span>{i + 1}</span>
              )}

              {/* Active pulse ring */}
              {isActive && (
                <motion.div
                  className="absolute inset-0 rounded-full border border-amber"
                  initial={{ scale: 1, opacity: 0.6 }}
                  animate={{ scale: 1.5, opacity: 0 }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                />
              )}
            </div>

            <div className="min-w-0">
              <p
                className={cn(
                  "text-sm font-medium",
                  isActive ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {step.label}
              </p>
              <p className="text-xs text-muted-foreground/70">
                {step.description}
              </p>
            </div>

            {/* Active indicator bar */}
            {isActive && (
              <motion.div
                layoutId="active-step"
                className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-amber"
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              />
            )}
          </button>
        )
      })}
    </aside>
  )
}
