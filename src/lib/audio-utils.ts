/** Format seconds into mm:ss or hh:mm:ss */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
  }
  return `${m}:${String(s).padStart(2, "0")}`
}

/** Evenly distribute timestamps across lyric lines */
export function distributeTimestamps(
  lineCount: number,
  duration: number,
): Array<{ startTime: number; endTime: number }> {
  if (lineCount === 0) return []
  const perLine = duration / lineCount
  return Array.from({ length: lineCount }, (_, i) => ({
    startTime: i * perLine,
    endTime: (i + 1) * perLine,
  }))
}
