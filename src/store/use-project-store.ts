import { create } from "zustand"

import type {
  LyricLine,
  LyricDisplayMode,
  StyleState,
  TemplateId,
  VideoResolution,
} from "@/lib/types"

interface ProjectState extends StyleState {
  // Audio
  audioFile: File | null
  audioUrl: string | null
  audioDuration: number
  trimStart: number
  trimEnd: number

  // Lyrics
  lyrics: LyricLine[]
  displayMode: LyricDisplayMode

  // Style
  template: TemplateId
  templateConfig: Record<string, unknown>

  // Export
  resolution: VideoResolution

  // Editor navigation
  currentStep: number

  // Actions
  setAudio: (file: File) => void
  setAudioDuration: (duration: number) => void
  setTrim: (start: number, end: number) => void
  setLyrics: (lines: LyricLine[]) => void
  updateLyricLine: (id: string, changes: Partial<LyricLine>) => void
  setDisplayMode: (mode: LyricDisplayMode) => void
  setTemplate: (id: TemplateId, config?: Record<string, unknown>) => void
  updateTemplateConfig: (config: Record<string, unknown>) => void
  setStyle: (style: Partial<StyleState>) => void
  setTextPosition: (x: number, y: number) => void
  setResolution: (r: VideoResolution) => void
  setCurrentStep: (step: number) => void
}

export const useProjectStore = create<ProjectState>((set) => ({
  // Audio
  audioFile: null,
  audioUrl: null,
  audioDuration: 0,
  trimStart: 0,
  trimEnd: 0,

  // Lyrics
  lyrics: [],
  displayMode: "subtitle",

  // Style
  fontFamily: "Syne",
  fontSize: 32,
  fontColor: "#ffffff",
  textAlign: "center",
  textX: 50,
  textY: 80,
  template: "solid-dark",
  templateConfig: {},

  // Export
  resolution: "1080x1920",

  // Step
  currentStep: 0,

  // Actions
  setAudio: (file) =>
    set((state) => {
      if (state.audioUrl) URL.revokeObjectURL(state.audioUrl)
      return {
        audioFile: file,
        audioUrl: URL.createObjectURL(file),
        trimStart: 0,
        trimEnd: 0,
      }
    }),

  setAudioDuration: (audioDuration) => set({ audioDuration }),

  setTrim: (trimStart, trimEnd) => set({ trimStart, trimEnd }),

  setLyrics: (lyrics) => set({ lyrics }),

  updateLyricLine: (id, changes) =>
    set((state) => ({
      lyrics: state.lyrics.map((l) => (l.id === id ? { ...l, ...changes } : l)),
    })),

  setDisplayMode: (displayMode) => set({ displayMode }),

  setTemplate: (template, config = {}) =>
    set({ template, templateConfig: config }),

  updateTemplateConfig: (config) =>
    set((state) => ({
      templateConfig: { ...state.templateConfig, ...config },
    })),

  setStyle: (style) => set(style),

  setTextPosition: (textX, textY) => set({ textX, textY }),

  setResolution: (resolution) => set({ resolution }),

  setCurrentStep: (currentStep) => set({ currentStep }),
}))
