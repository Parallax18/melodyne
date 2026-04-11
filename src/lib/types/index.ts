export type LyricDisplayMode = "subtitle" | "karaoke" | "stacked" | "fade"

export type TemplateId =
  | "solid-dark"
  | "solid-color"
  | "gradient"
  | "image-bg"
  | "stickman-melancholy"

export type VideoResolution = "1080x1920" | "1080x1080" | "1920x1080"

export interface WordTimestamp {
  word: string
  start: number
  end: number
}

export interface LyricLine {
  id: string
  text: string
  startTime: number
  endTime: number
  words?: WordTimestamp[] // populated when transcribed via API, optional for manual entry
}

export interface TranscriptionSegment {
  text: string
  start: number
  end: number
  words: WordTimestamp[]
}

export interface TranscriptionResult {
  segments: TranscriptionSegment[]
  language: string
  duration: number
}

export interface UnsplashPhoto {
  id: string
  urls: { regular: string; small: string }
  alt_description: string | null
  user: { name: string }
}

export type TextAlign = "left" | "center" | "right"

export interface StyleState {
  fontFamily: string
  fontSize: number
  fontColor: string
  textAlign: TextAlign
  textX: number // 0–100 percentage of canvas width
  textY: number // 0–100 percentage of canvas height
}
