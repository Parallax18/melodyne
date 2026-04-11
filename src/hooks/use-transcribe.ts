import { useMutation } from "@tanstack/react-query"
import { nanoid } from "nanoid"

import { sliceAudioFile } from "@/lib/audio-utils"
import { HttpClient, MELODYNE_API } from "@/lib/http"
import type { LyricLine, TranscriptionResult } from "@/lib/types"

interface TranscribeParams {
  file: File
  trimStart: number
  trimEnd: number
}

async function transcribeAudio({
  file,
  trimStart,
  trimEnd,
}: TranscribeParams): Promise<TranscriptionResult> {
  const audioToSend = await sliceAudioFile(file, trimStart, trimEnd)

  const form = new FormData()
  form.append("audio", audioToSend)

  return HttpClient.post<TranscriptionResult>(MELODYNE_API, {
    url: "/transcribe",
    data: form,
    options: { headers: { "Content-Type": "multipart/form-data" } },
  })
}

export function segmentsToLyricLines(result: TranscriptionResult): LyricLine[] {
  return result.segments.map((seg) => ({
    id: nanoid(),
    text: seg.text,
    startTime: seg.start,
    endTime: seg.end,
    words: seg.words,
  }))
}

export function useTranscribe() {
  return useMutation({
    mutationFn: transcribeAudio,
    retry: false,
  })
}
