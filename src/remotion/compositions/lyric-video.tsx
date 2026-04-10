import { Audio, useVideoConfig } from "remotion"

import type {
  LyricDisplayMode,
  LyricLine,
  TemplateId,
  TextAlign,
} from "@/lib/types"
import { BackgroundLayer } from "@/remotion/components/background-layer"
import { LyricRenderer } from "@/remotion/components/lyric-renderer"
import { StickmanAnimation } from "@/remotion/components/stickman-animation"
import { useAudioSync } from "@/remotion/hooks/use-audio-sync"

export interface LyricVideoProps {
  audioUrl: string | null
  trimStart: number
  lyrics: LyricLine[]
  displayMode: LyricDisplayMode
  fontFamily: string
  fontSize: number
  fontColor: string
  textAlign: TextAlign
  textX: number
  textY: number
  template: TemplateId
  templateConfig: Record<string, unknown>
}

export function LyricVideo({
  audioUrl,
  trimStart,
  lyrics,
  displayMode,
  fontFamily,
  fontSize,
  fontColor,
  textAlign,
  textX,
  textY,
  template,
  templateConfig,
}: LyricVideoProps) {
  const { width, height, fps } = useVideoConfig()
  const { activeIndex } = useAudioSync(lyrics)

  return (
    <div style={{ width, height, position: "relative", overflow: "hidden" }}>
      {/* Background */}
      <BackgroundLayer
        template={template}
        templateConfig={templateConfig}
        width={width}
        height={height}
      />

      {/* Stickman (only for melancholy template) */}
      {template === "stickman-melancholy" && (
        <StickmanAnimation
          width={width}
          height={height}
          hasNewLine={activeIndex > 0}
        />
      )}

      {/* Audio — startFrom skips N frames into the file, matching the trim */}
      {audioUrl && (
        <Audio src={audioUrl} startFrom={Math.floor(trimStart * fps)} />
      )}

      {/* Lyrics */}
      <LyricRenderer
        lyrics={lyrics}
        displayMode={displayMode}
        fontFamily={fontFamily}
        fontSize={fontSize}
        fontColor={fontColor}
        textAlign={textAlign}
        textX={textX}
        textY={textY}
        width={width}
      />
    </div>
  )
}
