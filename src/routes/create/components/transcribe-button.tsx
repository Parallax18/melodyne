import { AnimatePresence, motion } from "motion/react"

import { useTranscribe, segmentsToLyricLines } from "@/hooks/use-transcribe"
import { useProjectStore } from "@/store/use-project-store"

export function TranscribeButton() {
  const audioFile = useProjectStore((s) => s.audioFile)
  const trimStart = useProjectStore((s) => s.trimStart)
  const trimEnd = useProjectStore((s) => s.trimEnd)
  const setLyrics = useProjectStore((s) => s.setLyrics)
  const { mutate, isPending, isError, error, isSuccess } = useTranscribe()

  function handleTranscribe() {
    if (!audioFile) return
    mutate(
      { file: audioFile, trimStart, trimEnd },
      {
        onSuccess: (result) => {
          setLyrics(segmentsToLyricLines(result))
        },
      },
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <motion.button
        onClick={handleTranscribe}
        disabled={!audioFile || isPending}
        whileHover={{ scale: audioFile && !isPending ? 1.01 : 1 }}
        whileTap={{ scale: 0.98 }}
        className="flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 py-2.5 text-sm font-medium text-foreground transition-all hover:border-border/60 hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isPending ? (
          <>
            <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-muted-foreground border-t-foreground" />
            Transcribing…
          </>
        ) : (
          "Auto-transcribe audio"
        )}
      </motion.button>

      <AnimatePresence>
        {isPending && (
          <motion.p
            key="loading"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-xs text-muted-foreground"
          >
            This can take 30–60 seconds depending on audio length. Hang tight.
          </motion.p>
        )}

        {isError && (
          <motion.p
            key="error"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-xs text-destructive"
          >
            {(error as { response?: { data?: { detail?: string } } })?.response
              ?.data?.detail ?? "Transcription failed. Is the API running?"}
          </motion.p>
        )}

        {isSuccess && (
          <motion.p
            key="success"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-xs text-green-500"
          >
            Lyrics synced. Review and edit below before continuing.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
