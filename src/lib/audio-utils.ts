/**
 * Slice an audio File to [startSec, endSec] using Web Audio API.
 * Returns a new File with the original name and type preserved.
 */
export async function sliceAudioFile(
  file: File,
  startSec: number,
  endSec: number,
): Promise<File> {
  // No meaningful trim — return original
  if (startSec <= 0 && endSec <= 0) return file

  const arrayBuffer = await file.arrayBuffer()
  const audioCtx = new AudioContext()
  const decoded = await audioCtx.decodeAudioData(arrayBuffer)
  await audioCtx.close()

  const sampleRate = decoded.sampleRate
  const effectiveEnd = endSec > startSec ? endSec : decoded.duration
  const startSample = Math.floor(startSec * sampleRate)
  const endSample = Math.min(
    Math.floor(effectiveEnd * sampleRate),
    decoded.length,
  )
  const frameCount = endSample - startSample

  const sliced = new OfflineAudioContext(
    decoded.numberOfChannels,
    frameCount,
    sampleRate,
  )

  const buffer = sliced.createBuffer(
    decoded.numberOfChannels,
    frameCount,
    sampleRate,
  )

  for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
    buffer
      .getChannelData(ch)
      .set(decoded.getChannelData(ch).subarray(startSample, endSample))
  }

  const source = sliced.createBufferSource()
  source.buffer = buffer
  source.connect(sliced.destination)
  source.start()
  await sliced.startRendering()

  // Encode to WAV
  const wav = encodeWav(buffer)
  return new File([wav], file.name.replace(/\.[^.]+$/, ".wav"), {
    type: "audio/wav",
  })
}

/** Encode an AudioBuffer to a WAV ArrayBuffer (PCM 16-bit) */
function encodeWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const numSamples = buffer.length
  const byteRate = sampleRate * numChannels * 2
  const blockAlign = numChannels * 2
  const dataSize = numSamples * blockAlign
  const wavBuffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(wavBuffer)

  function writeStr(offset: number, str: string) {
    for (let i = 0; i < str.length; i++)
      view.setUint8(offset + i, str.charCodeAt(i))
  }

  writeStr(0, "RIFF")
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, "WAVE")
  writeStr(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true) // bits per sample
  writeStr(36, "data")
  view.setUint32(40, dataSize, true)

  // Interleave channels
  let offset = 44
  for (let i = 0; i < numSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]!))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }

  return wavBuffer
}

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
