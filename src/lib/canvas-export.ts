import type {
  LyricDisplayMode,
  LyricLine,
  TemplateId,
  TextAlign,
} from "@/lib/types"
import { downloadBlob } from "@/lib/export-utils"

export interface CanvasExportOptions {
  compositionWidth: number
  compositionHeight: number
  durationInFrames: number
  fps: number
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
  onProgress?: (ratio: number) => void
}

export async function exportToWebM(opts: CanvasExportOptions): Promise<void> {
  const {
    compositionWidth,
    compositionHeight,
    durationInFrames,
    fps,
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
    onProgress,
  } = opts

  // Wait for all Google Fonts to be fully loaded before drawing
  await document.fonts.ready

  // Pre-load background image so drawImage() works synchronously per frame
  let bgImage: HTMLImageElement | null = null
  if (template === "image-bg" && templateConfig.imageUrl) {
    bgImage = await loadImage(templateConfig.imageUrl as string).catch(() => null)
  }

  // Offscreen canvas at full composition resolution
  const canvas = document.createElement("canvas")
  canvas.width = compositionWidth
  canvas.height = compositionHeight

  // Capture stream from canvas
  const stream = canvas.captureStream(fps)

  // Mix in audio — seek to trimStart only after the file is ready
  let audioEl: HTMLAudioElement | null = null
  let audioCtx: AudioContext | null = null
  if (audioUrl) {
    audioEl = document.createElement("audio")
    audioEl.crossOrigin = "anonymous" // must be set before src
    audioEl.preload = "auto"
    audioEl.src = audioUrl

    // Wait until we can seek, then seek, then wait for the seek to land
    await new Promise<void>((resolve, reject) => {
      audioEl!.addEventListener("error", reject, { once: true })
      audioEl!.addEventListener(
        "loadedmetadata",
        () => {
          audioEl!.currentTime = trimStart
          if (Math.abs(audioEl!.currentTime - trimStart) < 0.05) {
            resolve()
          } else {
            audioEl!.addEventListener("seeked", () => resolve(), { once: true })
          }
        },
        { once: true },
      )
    })

    audioCtx = new AudioContext()
    const src = audioCtx.createMediaElementSource(audioEl)
    const dest = audioCtx.createMediaStreamDestination()
    src.connect(dest)
    const audioTrack = dest.stream.getAudioTracks()[0]
    if (audioTrack) stream.addTrack(audioTrack)
  }

  // Pick best supported codec
  const mimeType = pickMimeType()
  const recorder = new MediaRecorder(stream, { mimeType })
  const chunks: Blob[] = []

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  const finished = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType })
      const ext = mimeType.startsWith("video/mp4") ? "mp4" : "webm"
      downloadBlob(blob, `melodyne-lyric-video.${ext}`)
      resolve()
    }
  })

  recorder.start()
  audioEl?.play()

  // Render frame-by-frame at real-time pace so the stream timing is correct
  const frameMs = 1000 / fps
  for (let frame = 0; frame <= durationInFrames; frame++) {
    renderFrame(canvas, frame, fps, {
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
      bgImage,
    })
    onProgress?.(frame / durationInFrames)
    await sleep(frameMs)
  }

  recorder.stop()
  audioEl?.pause()
  audioCtx?.close()

  await finished
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })
}

function pickMimeType(): string {
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ]
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? "video/webm"
}

// ─── Per-frame renderer ───────────────────────────────────────────────────────

interface FrameProps {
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
  bgImage: HTMLImageElement | null
}

function renderFrame(
  canvas: HTMLCanvasElement,
  frame: number,
  fps: number,
  props: FrameProps,
) {
  const ctx = canvas.getContext("2d")!
  const { width, height } = canvas
  const currentTime = frame / fps

  ctx.clearRect(0, 0, width, height)

  drawBackground(ctx, width, height, props.template, props.templateConfig, props.bgImage)

  const { activeLine, activeIndex } = findActiveLine(props.lyrics, currentTime)

  if (activeLine) {
    drawLyrics(ctx, {
      frame,
      fps,
      width,
      height,
      activeLine,
      activeIndex,
      lyrics: props.lyrics,
      displayMode: props.displayMode,
      fontFamily: props.fontFamily,
      fontSize: props.fontSize,
      fontColor: props.fontColor,
      textAlign: props.textAlign,
      textX: props.textX,
      textY: props.textY,
      currentTime,
    })
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  template: TemplateId,
  config: Record<string, unknown>,
  bgImage: HTMLImageElement | null,
) {
  switch (template) {
    case "solid-dark":
      ctx.fillStyle = "#0a0a0a"
      ctx.fillRect(0, 0, w, h)
      break

    case "solid-color":
      ctx.fillStyle = (config.bgColor as string) ?? "#1a3a5c"
      ctx.fillRect(0, 0, w, h)
      break

    case "gradient": {
      const from = (config.gradFrom as string) ?? "#1a0a2e"
      const to = (config.gradTo as string) ?? "#0d1f4a"
      const grad = ctx.createLinearGradient(0, 0, w, h)
      grad.addColorStop(0, from)
      grad.addColorStop(1, to)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
      break
    }

    case "image-bg":
      if (bgImage) {
        drawImageCover(ctx, bgImage, 0, 0, w, h)
        ctx.fillStyle = "rgba(0,0,0,0.5)"
        ctx.fillRect(0, 0, w, h)
      } else {
        ctx.fillStyle = "#111"
        ctx.fillRect(0, 0, w, h)
      }
      break

    case "stickman-melancholy":
      ctx.fillStyle = "#0d0d1a"
      ctx.fillRect(0, 0, w, h)
      break

    default:
      ctx.fillStyle = "#0a0a0a"
      ctx.fillRect(0, 0, w, h)
  }
}

/** Draw an image cropped to fill (x,y,w,h) without distorting — like object-fit:cover */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const imgAspect = img.naturalWidth / img.naturalHeight
  const canvasAspect = w / h

  let srcX: number, srcY: number, srcW: number, srcH: number

  if (imgAspect > canvasAspect) {
    // Image is wider than the canvas — fit by height, crop the sides
    srcH = img.naturalHeight
    srcW = srcH * canvasAspect
    srcX = (img.naturalWidth - srcW) / 2
    srcY = 0
  } else {
    // Image is taller than the canvas — fit by width, crop top/bottom
    srcW = img.naturalWidth
    srcH = srcW / canvasAspect
    srcX = 0
    srcY = (img.naturalHeight - srcH) / 2
  }

  ctx.drawImage(img, srcX, srcY, srcW, srcH, x, y, w, h)
}

function findActiveLine(lyrics: LyricLine[], currentTime: number) {
  let activeIndex = -1
  for (let i = lyrics.length - 1; i >= 0; i--) {
    if (lyrics[i]!.startTime <= currentTime) {
      activeIndex = i
      break
    }
  }
  const activeLine =
    activeIndex >= 0 && lyrics[activeIndex]!.endTime > currentTime
      ? lyrics[activeIndex]!
      : null
  return { activeLine, activeIndex }
}

interface LyricDrawProps {
  frame: number
  fps: number
  width: number
  height: number
  activeLine: LyricLine
  activeIndex: number
  lyrics: LyricLine[]
  displayMode: LyricDisplayMode
  fontFamily: string
  fontSize: number
  fontColor: string
  textAlign: TextAlign
  textX: number
  textY: number
  currentTime: number
}

function drawLyrics(ctx: CanvasRenderingContext2D, p: LyricDrawProps) {
  const anchorX = (p.textX / 100) * p.width
  const anchorY = (p.textY / 100) * p.height
  const lineHeight = p.fontSize * 1.35
  const maxWidth = p.width * 0.88
  const align = p.textAlign as CanvasTextAlign

  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.85)"
  ctx.shadowBlur = 24

  switch (p.displayMode) {
    case "subtitle": {
      const opacity = fadeIn(p.frame - p.activeLine.startTime * p.fps, p.fps * 0.25)
      ctx.globalAlpha = opacity
      fillWrappedText(ctx, p.activeLine.text, anchorX, anchorY, p.fontFamily, p.fontSize, p.fontColor, align, maxWidth, lineHeight)
      break
    }

    case "fade": {
      const lineDuration = (p.activeLine.endTime - p.activeLine.startTime) * p.fps
      const lineFrame = p.frame - p.activeLine.startTime * p.fps
      const opacity = fadeInOut(lineFrame, lineDuration, p.fps * 0.35)
      ctx.globalAlpha = opacity
      fillWrappedText(ctx, p.activeLine.text, anchorX, anchorY, p.fontFamily, p.fontSize, p.fontColor, align, maxWidth, lineHeight)
      break
    }

    case "karaoke": {
      const visible = p.lyrics.slice(
        Math.max(0, p.activeIndex - 1),
        p.activeIndex + 2,
      )
      visible.forEach((line, i) => {
        const isActive = line === p.activeLine
        const isPast = line.endTime < p.currentTime
        ctx.globalAlpha = isPast ? 0.3 : isActive ? 1 : 0.5
        const color = isActive ? "#e8b84b" : p.fontColor
        const offsetY = (i - 1) * lineHeight
        fillWrappedText(ctx, line.text, anchorX, anchorY + offsetY, p.fontFamily, p.fontSize, color, align, maxWidth, lineHeight)
      })
      break
    }

    case "stacked": {
      const lastThree = p.lyrics.slice(
        Math.max(0, p.activeIndex - 2),
        p.activeIndex + 1,
      )
      lastThree.forEach((line, i) => {
        const opacity = i === lastThree.length - 1 ? 1 : i === lastThree.length - 2 ? 0.5 : 0.2
        ctx.globalAlpha = opacity
        const relIdx = i - (lastThree.length - 1)
        fillWrappedText(ctx, line.text, anchorX, anchorY + relIdx * lineHeight, p.fontFamily, p.fontSize, p.fontColor, align, maxWidth, lineHeight)
      })
      break
    }
  }

  ctx.restore()
}

function fillWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontFamily: string,
  fontSize: number,
  color: string,
  align: CanvasTextAlign,
  maxWidth: number,
  lineHeight: number,
) {
  ctx.font = `${fontSize}px "${fontFamily}"`
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = "middle"

  // Word-wrap
  const words = text.split(" ")
  const lines: string[] = []
  let current = ""

  for (const word of words) {
    const test = current ? `${current} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current)
      current = word
    } else {
      current = test
    }
  }
  if (current) lines.push(current)

  const totalH = (lines.length - 1) * lineHeight
  lines.forEach((line, i) => {
    ctx.fillText(line, x, y - totalH / 2 + i * lineHeight)
  })
}

function fadeIn(framesSinceStart: number, fadeFrames: number): number {
  if (framesSinceStart <= 0) return 0
  if (framesSinceStart >= fadeFrames) return 1
  return framesSinceStart / fadeFrames
}

function fadeInOut(framesSinceStart: number, totalFrames: number, fadeFrames: number): number {
  if (framesSinceStart <= 0 || framesSinceStart >= totalFrames) return 0
  const fadeIn = Math.min(1, framesSinceStart / fadeFrames)
  const fadeOut = Math.min(1, (totalFrames - framesSinceStart) / fadeFrames)
  return Math.min(fadeIn, fadeOut)
}
