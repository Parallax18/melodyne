import { interpolate, useCurrentFrame, useVideoConfig } from "remotion"

import type { LyricDisplayMode, LyricLine } from "@/lib/types"
import { useAudioSync } from "@/remotion/hooks/use-audio-sync"

interface LyricRendererProps {
  lyrics: LyricLine[]
  displayMode: LyricDisplayMode
  fontFamily: string
  fontSize: number
  fontColor: string
  textAlign: "left" | "center" | "right"
  textX: number
  textY: number
  width: number
}

export function LyricRenderer({
  lyrics,
  displayMode,
  fontFamily,
  fontSize,
  fontColor,
  textAlign,
  textX,
  textY,
  width,
}: LyricRendererProps) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { activeLine, activeIndex } = useAudioSync(lyrics)

  const scale = width / 1080
  const scaledFont = fontSize * scale

  const baseTextStyle: React.CSSProperties = {
    fontFamily,
    fontSize: scaledFont,
    color: fontColor,
    textAlign,
    lineHeight: 1.3,
    margin: 0,
  }

  // All modes share this absolute position wrapper.
  // textX/textY are 0–100 percentages of the canvas.
  const posStyle: React.CSSProperties = {
    position: "absolute",
    left: `${textX}%`,
    top: `${textY}%`,
    transform: "translate(-50%, -50%)",
    width: `${Math.min(90, 100 - Math.abs(textX - 50) * 1.5)}%`,
  }

  switch (displayMode) {
    case "subtitle":
      return (
        <SubtitleMode
          activeLine={activeLine}
          frame={frame}
          fps={fps}
          baseStyle={baseTextStyle}
          posStyle={posStyle}
        />
      )
    case "karaoke":
      return (
        <KaraokeMode
          lyrics={lyrics}
          activeIndex={activeIndex}
          activeLine={activeLine}
          frame={frame}
          fps={fps}
          baseStyle={baseTextStyle}
          posStyle={posStyle}
          scale={scale}
        />
      )
    case "stacked":
      return (
        <StackedMode
          lyrics={lyrics}
          activeIndex={activeIndex}
          baseStyle={baseTextStyle}
          posStyle={posStyle}
          scale={scale}
        />
      )
    case "fade":
      return (
        <FadeMode
          activeLine={activeLine}
          frame={frame}
          fps={fps}
          baseStyle={baseTextStyle}
          posStyle={posStyle}
        />
      )
    default:
      return null
  }
}

interface BaseModeProps {
  activeLine: LyricLine | null
  frame: number
  fps: number
  baseStyle: React.CSSProperties
  posStyle: React.CSSProperties
}

function SubtitleMode({ activeLine, frame, fps, baseStyle, posStyle }: BaseModeProps) {
  const opacity = activeLine
    ? interpolate(frame, [0, fps * 0.2], [0, 1], { extrapolateRight: "clamp" })
    : 0

  return (
    <div style={{ ...posStyle, opacity }}>
      {activeLine && (
        <p style={{ ...baseStyle, textShadow: "0 2px 16px rgba(0,0,0,0.8)" }}>
          {activeLine.text}
        </p>
      )}
    </div>
  )
}

interface KaraokeModeProps extends BaseModeProps {
  lyrics: LyricLine[]
  activeIndex: number
  scale: number
}

function KaraokeMode({
  lyrics,
  activeIndex,
  activeLine,
  frame,
  fps,
  baseStyle,
  posStyle,
  scale,
}: KaraokeModeProps) {
  const currentTime = frame / fps
  const visibleLines = lyrics.slice(Math.max(0, activeIndex - 1), activeIndex + 2)

  return (
    <div
      style={{
        ...posStyle,
        display: "flex",
        flexDirection: "column",
        gap: 12 * scale,
      }}
    >
      {visibleLines.map((line) => {
        const isActive = line === activeLine
        const isPast = line.endTime < currentTime
        const opacity = isPast ? 0.3 : isActive ? 1 : 0.5

        return (
          <p
            key={line.id}
            style={{
              ...baseStyle,
              opacity,
              color: isActive ? "#e8b84b" : baseStyle.color,
            }}
          >
            {line.text}
          </p>
        )
      })}
    </div>
  )
}

interface StackedModeProps {
  lyrics: LyricLine[]
  activeIndex: number
  baseStyle: React.CSSProperties
  posStyle: React.CSSProperties
  scale: number
}

function StackedMode({ lyrics, activeIndex, baseStyle, posStyle, scale }: StackedModeProps) {
  const lastThree = lyrics.slice(Math.max(0, activeIndex - 2), activeIndex + 1)

  return (
    <div
      style={{
        ...posStyle,
        display: "flex",
        flexDirection: "column",
        gap: 8 * scale,
      }}
    >
      {lastThree.map((line, i) => {
        const opacity =
          i === lastThree.length - 1 ? 1 : i === lastThree.length - 2 ? 0.5 : 0.2
        return (
          <p key={line.id} style={{ ...baseStyle, opacity }}>
            {line.text}
          </p>
        )
      })}
    </div>
  )
}

function FadeMode({ activeLine, frame, fps, baseStyle, posStyle }: BaseModeProps) {
  const opacity = activeLine
    ? interpolate(
        frame % (fps * 2),
        [0, fps * 0.4, fps * 1.6, fps * 2],
        [0, 1, 1, 0],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
      )
    : 0

  return (
    <div style={{ ...posStyle, opacity }}>
      {activeLine && (
        <p style={{ ...baseStyle, textShadow: "0 4px 32px rgba(0,0,0,0.6)" }}>
          {activeLine.text}
        </p>
      )}
    </div>
  )
}
