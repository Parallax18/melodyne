import { useCurrentFrame, useVideoConfig } from "remotion"

import type { LyricLine } from "@/lib/types"

interface AudioSyncResult {
  activeLine: LyricLine | null
  activeIndex: number
  progress: number // 0–1 within active line
}

export function useAudioSync(lyrics: LyricLine[]): AudioSyncResult {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const currentTime = frame / fps

  let activeIndex = -1
  for (let i = lyrics.length - 1; i >= 0; i--) {
    if (lyrics[i]!.startTime <= currentTime) {
      activeIndex = i
      break
    }
  }

  const activeLine = activeIndex >= 0 ? (lyrics[activeIndex] ?? null) : null

  const progress =
    activeLine && activeLine.endTime > activeLine.startTime
      ? Math.min(
          1,
          (currentTime - activeLine.startTime) /
            (activeLine.endTime - activeLine.startTime),
        )
      : 0

  return { activeLine, activeIndex, progress }
}
