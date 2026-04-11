import { useNavigate } from "react-router-dom"
import { AnimatePresence, motion } from "motion/react"

import { useProjectStore } from "@/store/use-project-store"
import { StepSidebar } from "./components/step-sidebar"
import { AudioUploader } from "./components/audio-uploader"
import { WaveformTrimmer } from "./components/waveform-trimmer"
import { LyricsEditor } from "./components/lyrics-editor"
import { TemplateGrid } from "./components/template-grid"
import { StylePreview } from "./components/style-preview"
import { ResolutionPicker } from "./components/resolution-picker"

const STEP_COUNT = 4

export default function CreatePage() {
  const navigate = useNavigate()
  const { currentStep, setCurrentStep, audioFile, audioUrl } =
    useProjectStore()

  function goNext() {
    if (currentStep < STEP_COUNT - 1) setCurrentStep(currentStep + 1)
    else navigate("/preview")
  }

  function goPrev() {
    if (currentStep > 0) setCurrentStep(currentStep - 1)
  }

  const canAdvance = (() => {
    if (currentStep === 0) return !!audioFile
    return true
  })()

  const isStyleStep = currentStep === 2
  const isLyricsStep = currentStep === 1

  return (
    <div className="flex h-svh overflow-hidden bg-background">
      <StepSidebar currentStep={currentStep} onStepClick={setCurrentStep} />

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            {isStyleStep ? (
              /* Step 3 — two-column: controls left, live preview right */
              <motion.div
                key="style-step"
                className="flex h-full"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                {/* Left: template + style controls (scrollable) */}
                <div className="w-[420px] shrink-0 overflow-y-auto border-r border-border p-8">
                  <TemplateGrid />
                </div>

                {/* Right: interactive preview */}
                <div className="flex flex-1 items-center justify-center bg-[#050505]">
                  <StylePreview />
                </div>
              </motion.div>
            ) : isLyricsStep ? (
              /* Step 2 — full-width lyrics timeline */
              <motion.div
                key="lyrics-step"
                className="h-full overflow-hidden"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                <LyricsEditor />
              </motion.div>
            ) : (
              /* All other steps — centered single column */
              <motion.div
                key={currentStep}
                className="h-full overflow-y-auto p-8"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                <div className="mx-auto h-full max-w-2xl">
                  {currentStep === 0 && (
                    <div className="flex h-full flex-col gap-6">
                      <AudioUploader />
                      {audioUrl && <WaveformTrimmer />}
                    </div>
                  )}
                  {currentStep === 3 && <ResolutionPicker />}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom nav */}
        <div className="flex items-center justify-between border-t border-border bg-surface-1 px-8 py-4">
          <button
            onClick={goPrev}
            disabled={currentStep === 0}
            className="flex items-center gap-2 text-sm text-muted-foreground transition-all hover:text-foreground disabled:pointer-events-none disabled:opacity-0"
          >
            ← Back
          </button>

          <div className="flex items-center gap-2">
            {Array.from({ length: STEP_COUNT }).map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === currentStep
                    ? "w-6 bg-amber"
                    : i < currentStep
                      ? "w-1.5 bg-amber/40"
                      : "w-1.5 bg-border"
                }`}
              />
            ))}
          </div>

          <motion.button
            onClick={goNext}
            disabled={!canAdvance}
            className="flex items-center gap-2 rounded-xl bg-amber px-5 py-2.5 text-sm font-semibold text-background transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            whileHover={canAdvance ? { scale: 1.02 } : {}}
            whileTap={canAdvance ? { scale: 0.98 } : {}}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            {currentStep === STEP_COUNT - 1 ? "Preview →" : "Continue →"}
          </motion.button>
        </div>
      </div>
    </div>
  )
}
