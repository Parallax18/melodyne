/**
 * canvas-export.ts
 *
 * Renders the lyric video frame-by-frame onto an offscreen <canvas> and mixes
 * in the audio track via the Web Audio API, then packages everything into a
 * WebM (or MP4) file using the MediaRecorder API.
 *
 * ─── WHY WALL-CLOCK TIME FOR SYNC ────────────────────────────────────────────
 * Early versions paced the render loop with `await sleep(frameMs)` and used
 * `frame / fps` as `currentTime` for lyric lookup. The problem: `setTimeout`
 * is not accurate. The browser fires it late due to event-loop pressure, GC
 * pauses, and tab throttling. Each frame slips a few milliseconds. Over a long
 * video those slips compound — the rendered canvas can fall seconds behind the
 * audio, which runs off the system clock and never drifts.
 *
 * The fix is to derive `currentTime` from `performance.now()` — the same clock
 * the audio element uses internally. Both the audio and the lyric renderer now
 * agree on what "now" means, so they stay locked together regardless of how
 * accurately individual `setTimeout` calls fire.
 * ─────────────────────────────────────────────────────────────────────────────
 */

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

  // Ensure all Google Fonts referenced in the style controls are available
  // before we attempt to draw text — otherwise the browser falls back to a
  // system font for the first few frames.
  await document.fonts.ready

  // Pre-load the background image once so every call to drawImage() inside
  // the per-frame renderer can execute synchronously without network latency.
  let bgImage: HTMLImageElement | null = null
  if (template === "image-bg" && templateConfig.imageUrl) {
    bgImage = await loadImage(templateConfig.imageUrl as string).catch(() => null)
  }

  // ── Canvas setup ────────────────────────────────────────────────────────────
  // The canvas lives entirely off-screen. captureStream() turns its pixel
  // output into a live video track that MediaRecorder can encode.
  const canvas = document.createElement("canvas")
  canvas.width = compositionWidth
  canvas.height = compositionHeight

  // captureStream(fps) hints the desired capture rate; the actual rate is
  // determined by how often we call renderFrame() in the loop below.
  const stream = canvas.captureStream(fps)

  // ── Audio setup ─────────────────────────────────────────────────────────────
  // We route the <audio> element through the Web Audio API so we can capture
  // its decoded output as a MediaStream track and hand it to MediaRecorder.
  // Without this, the recorded file would have no audio.
  let audioEl: HTMLAudioElement | null = null
  let audioCtx: AudioContext | null = null

  if (audioUrl) {
    audioEl = document.createElement("audio")

    // crossOrigin must be set BEFORE assigning src, or CORS headers are
    // ignored and the Web Audio API will refuse to process the element.
    audioEl.crossOrigin = "anonymous"
    audioEl.preload = "auto"
    audioEl.src = audioUrl

    // Wait for `loadedmetadata` so we can safely seek to trimStart.
    // Then wait for the seek to finish (`seeked`) before continuing.
    await new Promise<void>((resolve, reject) => {
      audioEl!.addEventListener("error", reject, { once: true })
      audioEl!.addEventListener(
        "loadedmetadata",
        () => {
          audioEl!.currentTime = trimStart

          // Some browsers update currentTime synchronously on short seeks;
          // others fire 'seeked' asynchronously.  Handle both.
          if (Math.abs(audioEl!.currentTime - trimStart) < 0.05) {
            resolve()
          } else {
            audioEl!.addEventListener("seeked", () => resolve(), { once: true })
          }
        },
        { once: true },
      )
    })

    // Wire the audio element → Web Audio → MediaStream destination so
    // MediaRecorder picks up the audio track alongside the canvas video track.
    audioCtx = new AudioContext()
    const src = audioCtx.createMediaElementSource(audioEl)
    const dest = audioCtx.createMediaStreamDestination()
    src.connect(dest)

    const audioTrack = dest.stream.getAudioTracks()[0]
    if (audioTrack) stream.addTrack(audioTrack)
  }

  // ── MediaRecorder setup ─────────────────────────────────────────────────────
  const mimeType = pickMimeType()
  const recorder = new MediaRecorder(stream, { mimeType })
  const chunks: Blob[] = []

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  // `finished` resolves after the recorder stops and the Blob is downloaded.
  const finished = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType })
      const ext = mimeType.startsWith("video/mp4") ? "mp4" : "webm"
      downloadBlob(blob, `melodyne-lyric-video.${ext}`)
      resolve()
    }
  })

  // ── Start recording ─────────────────────────────────────────────────────────
  // Start the recorder first, then play the audio, then immediately snapshot
  // the wall-clock start time.  All three must happen in the same microtask
  // flush so the audio clock and our performance.now() reference are as close
  // together as possible.
  recorder.start()

  // await play() to confirm the browser has started the audio pipeline.
  // For blob: URLs this resolves almost instantly; it matters because
  // autoplay policies could otherwise silently swallow the call.
  if (audioEl) await audioEl.play()

  // This is the reference point for all currentTime calculations.
  // performance.now() has sub-millisecond resolution and matches the internal
  // clock the AudioContext uses, so lyrics derived from it stay in sync with
  // the audio throughout the entire render loop.
  const startTs = performance.now()

  // ── Render loop ─────────────────────────────────────────────────────────────
  // We still count frames so we know when to stop and can report progress, but
  // currentTime is derived from elapsed wall-clock time rather than frame / fps.
  const frameMs = 1000 / fps
  const totalDurationSec = durationInFrames / fps

  for (let frame = 0; frame <= durationInFrames; frame++) {
    // ── currentTime: wall-clock elapsed, not frame / fps ────────────────────
    // This is the crux of the sync fix.  The audio element advances according
    // to the system clock.  By using the same clock here, lyric lookup and
    // animation calculations always reflect the true playback position.
    const elapsed = (performance.now() - startTs) / 1000

    // Clamp to the composition duration so we don't render past the end if
    // the loop runs slightly long on the final frame.
    const currentTime = Math.min(elapsed, totalDurationSec)

    renderFrame(canvas, currentTime, fps, {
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

    // ── Frame pacing: sleep until this frame's scheduled end time ────────────
    // Instead of sleeping for a fixed `frameMs` from *now* (which accumulates
    // drift when rendering takes non-zero time), we sleep until the absolute
    // wall-clock target for the next frame.  If rendering was slow and we're
    // already past the target, the delay is 0 — we just continue immediately.
    const nextFrameTargetMs = startTs + (frame + 1) * frameMs
    const delay = nextFrameTargetMs - performance.now()
    if (delay > 0) await sleep(delay)
  }

  // ── Tear down ────────────────────────────────────────────────────────────────
  recorder.stop()
  audioEl?.pause()
  audioCtx?.close()

  await finished
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

/** Promise-based wrapper around setTimeout. */
function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

/** Load an image from a URL, resolving once it's fully decoded. */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })
}

/**
 * Return the best-quality codec the current browser can encode.
 * VP9+Opus is preferred (smaller files, better quality); VP8 is the fallback.
 */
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

/**
 * Render a single frame onto the canvas.
 *
 * @param canvas    The offscreen canvas being captured by MediaRecorder.
 * @param currentTime  Seconds elapsed since recording started — derived from
 *                  performance.now() so it matches the audio clock exactly.
 * @param fps       Frames per second of the composition.
 * @param props     All visual properties (lyrics, template, style…).
 */
function renderFrame(
  canvas: HTMLCanvasElement,
  currentTime: number,
  fps: number,
  props: FrameProps,
) {
  const ctx = canvas.getContext("2d")!
  const { width, height } = canvas

  ctx.clearRect(0, 0, width, height)

  drawBackground(ctx, width, height, props.template, props.templateConfig, props.bgImage)

  // Find which lyric line, if any, is active at this exact moment.
  const { activeLine, activeIndex } = findActiveLine(props.lyrics, currentTime)

  if (activeLine) {
    drawLyrics(ctx, {
      currentTime,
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
    })
  }
}

// ─── Background ───────────────────────────────────────────────────────────────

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
        // object-fit: cover — crop the image to fill the canvas without distortion
        drawImageCover(ctx, bgImage, 0, 0, w, h)
        // Dark gradient overlay so text remains readable over bright photos
        ctx.fillStyle = "rgba(0,0,0,0.5)"
        ctx.fillRect(0, 0, w, h)
      } else {
        ctx.fillStyle = "#111"
        ctx.fillRect(0, 0, w, h)
      }
      break

    case "stickman-melancholy":
      // The stickman SVG animation lives in the Remotion Player only;
      // the canvas export uses the same background colour without the SVG.
      ctx.fillStyle = "#0d0d1a"
      ctx.fillRect(0, 0, w, h)
      break

    default:
      ctx.fillStyle = "#0a0a0a"
      ctx.fillRect(0, 0, w, h)
  }
}

/**
 * Draw `img` scaled and cropped to fill (x, y, w, h) — the Canvas equivalent
 * of CSS `object-fit: cover`.
 */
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
    // Image is wider than the target: fit height, crop the sides symmetrically
    srcH = img.naturalHeight
    srcW = srcH * canvasAspect
    srcX = (img.naturalWidth - srcW) / 2
    srcY = 0
  } else {
    // Image is taller than the target: fit width, crop top/bottom symmetrically
    srcW = img.naturalWidth
    srcH = srcW / canvasAspect
    srcX = 0
    srcY = (img.naturalHeight - srcH) / 2
  }

  ctx.drawImage(img, srcX, srcY, srcW, srcH, x, y, w, h)
}

// ─── Active-line lookup ───────────────────────────────────────────────────────

/**
 * Find the lyric line that should be visible at `currentTime`.
 * Searches backward from the end so the last matching line wins if timestamps
 * overlap (should not happen in practice but is a safe tie-break).
 */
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

// ─── Lyric renderer ───────────────────────────────────────────────────────────

interface LyricDrawProps {
  /** Actual elapsed seconds — the single source of truth for all timing. */
  currentTime: number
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
}

function drawLyrics(ctx: CanvasRenderingContext2D, p: LyricDrawProps) {
  const anchorX = (p.textX / 100) * p.width
  const anchorY = (p.textY / 100) * p.height
  const lineHeight = p.fontSize * 1.35
  const maxWidth = p.width * 0.88
  const align = p.textAlign as CanvasTextAlign

  // Derive a continuous "frame number" from wall-clock time so animation
  // calculations (fade curves, offsets) remain consistent with the audio sync.
  // This replaces the old approach of passing the loop's frame counter, which
  // could diverge from real time due to setTimeout inaccuracy.
  const effectiveFrame = p.currentTime * p.fps

  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.85)"
  ctx.shadowBlur = 24

  switch (p.displayMode) {
    case "subtitle": {
      // Fade in over the first 25% of a second after the line starts.
      const framesSinceLineStart = effectiveFrame - p.activeLine.startTime * p.fps
      const opacity = fadeIn(framesSinceLineStart, p.fps * 0.25)
      ctx.globalAlpha = opacity
      fillWrappedText(
        ctx, p.activeLine.text, anchorX, anchorY,
        p.fontFamily, p.fontSize, p.fontColor, align, maxWidth, lineHeight,
      )
      break
    }

    case "fade": {
      // Cross-fade: ramp in at the start, ramp out before the line ends.
      const lineDuration = (p.activeLine.endTime - p.activeLine.startTime) * p.fps
      const lineFrame = effectiveFrame - p.activeLine.startTime * p.fps
      const opacity = fadeInOut(lineFrame, lineDuration, p.fps * 0.35)
      ctx.globalAlpha = opacity
      fillWrappedText(
        ctx, p.activeLine.text, anchorX, anchorY,
        p.fontFamily, p.fontSize, p.fontColor, align, maxWidth, lineHeight,
      )
      break
    }

    case "karaoke": {
      // Show three lines: previous (dimmed), active (highlighted), next (muted).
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
        fillWrappedText(
          ctx, line.text, anchorX, anchorY + offsetY,
          p.fontFamily, p.fontSize, color, align, maxWidth, lineHeight,
        )
      })
      break
    }

    case "stacked": {
      // Show up to three recent lines stacked vertically with diminishing opacity.
      const lastThree = p.lyrics.slice(
        Math.max(0, p.activeIndex - 2),
        p.activeIndex + 1,
      )
      lastThree.forEach((line, i) => {
        const opacity =
          i === lastThree.length - 1 ? 1
          : i === lastThree.length - 2 ? 0.5
          : 0.2
        ctx.globalAlpha = opacity
        const relIdx = i - (lastThree.length - 1)
        fillWrappedText(
          ctx, line.text, anchorX, anchorY + relIdx * lineHeight,
          p.fontFamily, p.fontSize, p.fontColor, align, maxWidth, lineHeight,
        )
      })
      break
    }
  }

  ctx.restore()
}

// ─── Text utilities ───────────────────────────────────────────────────────────

/**
 * Draw `text` onto `ctx`, word-wrapping at `maxWidth` and centering the block
 * vertically around `y`.  Mirrors the multi-line text behaviour in the Remotion
 * LyricRenderer so exported frames match the preview.
 */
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

  // Greedy word-wrap: keep adding words until the line would exceed maxWidth,
  // then start a new line.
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

  // Centre the wrapped block vertically around the anchor point.
  const totalH = (lines.length - 1) * lineHeight
  lines.forEach((line, i) => {
    ctx.fillText(line, x, y - totalH / 2 + i * lineHeight)
  })
}

// ─── Animation helpers ────────────────────────────────────────────────────────

/**
 * Linear fade-in: 0 → 1 over `fadeFrames` frames.
 * `framesSinceStart` is a continuous value derived from wall-clock currentTime.
 */
function fadeIn(framesSinceStart: number, fadeFrames: number): number {
  if (framesSinceStart <= 0) return 0
  if (framesSinceStart >= fadeFrames) return 1
  return framesSinceStart / fadeFrames
}

/**
 * Symmetric fade-in / fade-out: ramps up over `fadeFrames` at the start and
 * ramps down over `fadeFrames` at the end of a `totalFrames` window.
 */
function fadeInOut(
  framesSinceStart: number,
  totalFrames: number,
  fadeFrames: number,
): number {
  if (framesSinceStart <= 0 || framesSinceStart >= totalFrames) return 0
  const fadeInValue = Math.min(1, framesSinceStart / fadeFrames)
  const fadeOutValue = Math.min(1, (totalFrames - framesSinceStart) / fadeFrames)
  return Math.min(fadeInValue, fadeOutValue)
}
