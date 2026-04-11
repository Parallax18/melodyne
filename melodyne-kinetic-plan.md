# Melodyne — Kinetic Typography Template (Remotion)

## Overview
Add a `kinetic` template and `scattered` display mode to the Remotion composition.
Words are choreographed independently — each gets its own position, scale, entry direction,
and timing offset. The result is explosive, editorial kinetic typography like the reference
frames: oversized text scattered across the screen, words flying in from different directions
on different beats.

---

## New Files to Create

```
src/remotion/
  templates/
    KineticTemplate.tsx          ← main composition wrapper for kinetic style
  components/
    KineticWord.tsx              ← single animated word unit
    KineticLine.tsx              ← orchestrates all words in a lyric line
    KineticBackground.tsx        ← bg switching between lines (black / color flash)
  utils/
    kineticLayout.ts             ← spatial zone assignment + entry direction logic
    kineticColor.ts              ← color per line based on mood tag
```

---

## Types — update `src/types/index.ts`

Add these to the existing types file:

```ts
// Mood tag for color drama system
export type LyricMood = 'default' | 'hype' | 'soft' | 'dark' | 'fire'

// Extend LyricLine
export interface LyricLine {
  id: string
  text: string
  startTime: number
  endTime: number
  words?: WordTimestamp[]
  mood?: LyricMood           // NEW — optional per-line mood
  accentColor?: string       // NEW — optional manual color override
}

// Spatial zone for word placement
export type SpatialZone =
  | 'top-left'
  | 'top-right'
  | 'top-center'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-right'

// Entry direction for word fly-in
export type EntryDirection = 'from-left' | 'from-right' | 'from-top' | 'from-bottom' | 'scale-up'

// Layout plan for a single word
export interface WordLayout {
  word: string
  zone: SpatialZone
  entryDirection: EntryDirection
  delayFrames: number        // stagger delay relative to line start
  scale: number              // 1.0 = normal, up to 3.0 for hero words
  rotation: number           // subtle tilt in degrees, -8 to 8
  color: string
  fontSize: number
}

// Add 'scattered' and 'kinetic' to display modes
export type LyricDisplayMode = 'subtitle' | 'karaoke' | 'stacked' | 'fade' | 'scattered'
export type TemplateId = 'solid-dark' | 'solid-color' | 'gradient' | 'image-bg' | 'stickman-melancholy' | 'kinetic'
```

---

## `src/remotion/utils/kineticLayout.ts`

This is the brain of the template. It takes an array of words and produces a `WordLayout[]`
— a deterministic spatial plan for how each word is positioned and animated.

Key rules:
- Use a seeded pseudo-random function (based on the word text + index) so the same lyrics
  always produce the same layout. Do NOT use `Math.random()` — Remotion renders frame-by-frame
  and must be deterministic.
- No two adjacent words share the same zone
- The longest/most important word in a line gets the largest scale (hero word)
- Short words (≤3 chars) get smaller scale and are placed at edges
- Words stagger in with increasing `delayFrames` — first word at 0, each subsequent +2 frames

```ts
import type { WordLayout, SpatialZone, EntryDirection, LyricMood } from '@/types'
import { moodToColor } from './kineticColor'

// Seeded deterministic pseudo-random — same input always same output
function seededRandom(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash % 1000) / 1000
}

const ALL_ZONES: SpatialZone[] = [
  'top-left', 'top-right', 'top-center',
  'center-left', 'center', 'center-right',
  'bottom-left', 'bottom-right'
]

const ENTRY_DIRECTIONS: EntryDirection[] = [
  'from-left', 'from-right', 'from-top', 'from-bottom', 'scale-up'
]

export function buildWordLayouts(
  words: string[],
  mood: LyricMood = 'default',
  accentColor?: string,
  fontSize: number = 80
): WordLayout[] {
  const usedZones = new Set<SpatialZone>()
  const baseColor = accentColor ?? moodToColor(mood)

  // Find the "hero" word — longest word that isn't a stop word
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'i'])
  const heroIndex = words.reduce((bestIdx, word, idx) => {
    if (stopWords.has(word.toLowerCase())) return bestIdx
    return word.length > (words[bestIdx]?.length ?? 0) ? idx : bestIdx
  }, 0)

  return words.map((word, idx) => {
    const seed = `${word}-${idx}`
    const rand = seededRandom(seed)
    const rand2 = seededRandom(`${seed}-2`)
    const rand3 = seededRandom(`${seed}-3`)

    // Pick zone — avoid repeating last used zone
    const availableZones = ALL_ZONES.filter(z => !usedZones.has(z))
    const zonePool = availableZones.length > 0 ? availableZones : ALL_ZONES
    const zone = zonePool[Math.floor(rand * zonePool.length)] as SpatialZone
    usedZones.clear()  // reset each word so zones can repeat after full cycle
    usedZones.add(zone)

    // Entry direction — vary per word
    const entryDirection = ENTRY_DIRECTIONS[Math.floor(rand2 * ENTRY_DIRECTIONS.length)]

    // Scale — hero word is 2.5–3x, short stop words 0.6–0.9x, others 1–1.8x
    let scale: number
    if (idx === heroIndex) {
      scale = 2.2 + rand * 0.8   // 2.2–3.0
    } else if (stopWords.has(word.toLowerCase()) || word.length <= 2) {
      scale = 0.55 + rand * 0.35  // 0.55–0.9
    } else {
      scale = 1.0 + rand * 0.8    // 1.0–1.8
    }

    // Rotation — subtle tilt, hero word slightly more dramatic
    const maxRotation = idx === heroIndex ? 5 : 8
    const rotation = (rand3 - 0.5) * 2 * maxRotation

    // Stagger delay — 2 frames per word
    const delayFrames = idx * 2

    // Font size — base * scale, hero gets extra bump
    const wordFontSize = idx === heroIndex
      ? Math.round(fontSize * 1.4)
      : Math.round(fontSize * 0.85)

    return {
      word,
      zone,
      entryDirection,
      delayFrames,
      scale,
      rotation,
      color: baseColor,
      fontSize: wordFontSize
    }
  })
}

// Convert SpatialZone → CSS position values (as % of container)
export function zoneToPosition(zone: SpatialZone): { x: string; y: string; alignX: string; alignY: string } {
  const positions: Record<SpatialZone, { x: string; y: string; alignX: string; alignY: string }> = {
    'top-left':      { x: '8%',  y: '10%', alignX: 'flex-start', alignY: 'flex-start' },
    'top-center':    { x: '50%', y: '8%',  alignX: 'center',     alignY: 'flex-start' },
    'top-right':     { x: '92%', y: '10%', alignX: 'flex-end',   alignY: 'flex-start' },
    'center-left':   { x: '5%',  y: '50%', alignX: 'flex-start', alignY: 'center'     },
    'center':        { x: '50%', y: '50%', alignX: 'center',     alignY: 'center'     },
    'center-right':  { x: '95%', y: '50%', alignX: 'flex-end',   alignY: 'center'     },
    'bottom-left':   { x: '8%',  y: '88%', alignX: 'flex-start', alignY: 'flex-end'   },
    'bottom-right':  { x: '92%', y: '90%', alignX: 'flex-end',   alignY: 'flex-end'   },
  }
  return positions[zone]
}
```

---

## `src/remotion/utils/kineticColor.ts`

```ts
import type { LyricMood } from '@/types'

const MOOD_COLORS: Record<LyricMood, string> = {
  default: '#FFFFFF',
  hype:    '#FF3C00',   // aggressive orange-red
  fire:    '#FF6B00',   // amber fire
  soft:    '#C8B8FF',   // muted lavender
  dark:    '#888888',   // desaturated gray
}

export function moodToColor(mood: LyricMood): string {
  return MOOD_COLORS[mood] ?? MOOD_COLORS.default
}

// Background flash color per mood — shown briefly when a new line hits
export function moodToBgFlash(mood: LyricMood): string | null {
  const flashes: Partial<Record<LyricMood, string>> = {
    hype: '#1A0000',
    fire: '#1A0800',
  }
  return flashes[mood] ?? null
}
```

---

## `src/remotion/components/KineticWord.tsx`

Single word unit. Handles its own enter animation via Remotion's `interpolate` + `spring`.
Words fly in from their assigned direction, land, then optionally pulse on beat.

```tsx
import { useCurrentFrame, useVideoConfig, interpolate, spring } from 'remotion'
import type { WordLayout } from '@/types'
import { zoneToPosition } from '../utils/kineticLayout'

interface KineticWordProps {
  layout: WordLayout
  lineStartFrame: number       // absolute frame when this lyric line begins
  lineEndFrame: number
}

export function KineticWord({ layout, lineStartFrame, lineEndFrame }: KineticWordProps) {
  const frame = useCurrentFrame()
  const { fps, width, height } = useVideoConfig()

  // Relative frame within this word's lifetime
  const wordStartFrame = lineStartFrame + layout.delayFrames
  const relativeFrame = frame - wordStartFrame

  // Don't render before word enters
  if (frame < wordStartFrame) return null

  // --- ENTER ANIMATION ---
  // Spring-based entry — snappy, physical feel
  const enterProgress = spring({
    frame: relativeFrame,
    fps,
    config: {
      stiffness: 380,
      damping: 28,
      mass: 0.8,
    },
  })

  // Translate from entry direction
  const TRAVEL_DISTANCE = 120   // px
  const translateMap = {
    'from-left':   { x: interpolate(enterProgress, [0, 1], [-TRAVEL_DISTANCE, 0]), y: 0 },
    'from-right':  { x: interpolate(enterProgress, [0, 1], [TRAVEL_DISTANCE, 0]),  y: 0 },
    'from-top':    { x: 0, y: interpolate(enterProgress, [0, 1], [-TRAVEL_DISTANCE, 0]) },
    'from-bottom': { x: 0, y: interpolate(enterProgress, [0, 1], [TRAVEL_DISTANCE, 0]) },
    'scale-up':    { x: 0, y: 0 },
  }

  const translate = translateMap[layout.entryDirection]

  // Scale — for 'scale-up', spring from 0. Others spring from 0.4
  const scaleFrom = layout.entryDirection === 'scale-up' ? 0 : 0.4
  const wordScale = interpolate(enterProgress, [0, 1], [scaleFrom, layout.scale], {
    extrapolateRight: 'clamp',
  })

  // --- EXIT ANIMATION ---
  // Quick fade out 6 frames before line ends
  const exitStart = lineEndFrame - 6
  const opacity = interpolate(
    frame,
    [wordStartFrame, wordStartFrame + 3, exitStart, lineEndFrame],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  )

  // --- IMPACT FLASH ---
  // Brief brightness flash on first 2 frames after word lands
  const flashProgress = interpolate(relativeFrame, [0, 2, 6], [1.4, 1.4, 1], {
    extrapolateRight: 'clamp',
    extrapolateLeft: 'clamp',
  })

  const pos = zoneToPosition(layout.zone)

  return (
    <div
      style={{
        position: 'absolute',
        left: pos.x,
        top: pos.y,
        transform: `
          translate(-50%, -50%)
          translateX(${translate.x}px)
          translateY(${translate.y}px)
          scale(${wordScale})
          rotate(${layout.rotation}deg)
        `,
        opacity,
        filter: `brightness(${flashProgress})`,
        fontFamily: '"Bebas Neue", "Barlow Condensed", sans-serif',
        fontWeight: 900,
        fontSize: layout.fontSize,
        color: layout.color,
        letterSpacing: '-0.02em',
        lineHeight: 1,
        textTransform: 'uppercase',
        // Outline for depth — mimics the reference shots
        WebkitTextStroke: `2px rgba(0,0,0,0.4)`,
        textShadow: `
          3px 3px 0px rgba(0,0,0,0.5),
          0px 0px 30px rgba(0,0,0,0.3)
        `,
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        userSelect: 'none',
        // Allow overflow — intentional cropping like reference
        overflow: 'visible',
      }}
    >
      {layout.word.toUpperCase()}
    </div>
  )
}
```

---

## `src/remotion/components/KineticLine.tsx`

Orchestrates all words in a single lyric line. Parses the line text, builds the layout plan,
and renders a `KineticWord` for each word.

```tsx
import { useVideoConfig } from 'remotion'
import type { LyricLine } from '@/types'
import { KineticWord } from './KineticWord'
import { buildWordLayouts } from '../utils/kineticLayout'

interface KineticLineProps {
  line: LyricLine
  fontSize?: number
}

export function KineticLine({ line, fontSize = 80 }: KineticLineProps) {
  const { fps } = useVideoConfig()

  const lineStartFrame = Math.round(line.startTime * fps)
  const lineEndFrame = Math.round(line.endTime * fps)

  // Split text into words, filter empty strings
  const words = line.text.split(' ').filter(Boolean)

  // Build deterministic layout plan
  const layouts = buildWordLayouts(
    words,
    line.mood ?? 'default',
    line.accentColor,
    fontSize
  )

  return (
    <>
      {layouts.map((layout, idx) => (
        <KineticWord
          key={`${line.id}-word-${idx}`}
          layout={layout}
          lineStartFrame={lineStartFrame}
          lineEndFrame={lineEndFrame}
        />
      ))}
    </>
  )
}
```

---

## `src/remotion/components/KineticBackground.tsx`

Handles the background for the kinetic template. When mood is `hype` or `fire`, briefly
flashes a deep tinted color when a new line hits, then settles back to near-black.

```tsx
import { useCurrentFrame, useVideoConfig, interpolate } from 'remotion'
import type { LyricLine } from '@/types'
import { moodToBgFlash } from '../utils/kineticColor'

interface KineticBackgroundProps {
  lyrics: LyricLine[]
  baseColor?: string    // default: '#0a0a0a'
}

export function KineticBackground({ lyrics, baseColor = '#0a0a0a' }: KineticBackgroundProps) {
  const frame = useCurrentFrame()
  const { fps, width, height } = useVideoConfig()

  // Find the active line
  const currentTime = frame / fps
  const activeLine = lyrics.find(
    l => currentTime >= l.startTime && currentTime < l.endTime
  )

  // If no flash mood, just render base color
  const flashColor = activeLine ? moodToBgFlash(activeLine.mood ?? 'default') : null

  if (!flashColor) {
    return (
      <div style={{
        position: 'absolute', inset: 0,
        backgroundColor: baseColor,
      }} />
    )
  }

  // Flash: at line start, briefly pop to flashColor, then fade to baseColor over 12 frames
  const lineStartFrame = Math.round((activeLine!.startTime) * fps)
  const flashProgress = interpolate(
    frame,
    [lineStartFrame, lineStartFrame + 2, lineStartFrame + 12],
    [0, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  )

  // Interpolate between baseColor and flashColor using mix approach
  // Use two absolutely-positioned divs with opacity blending
  return (
    <>
      <div style={{
        position: 'absolute', inset: 0,
        backgroundColor: baseColor,
      }} />
      <div style={{
        position: 'absolute', inset: 0,
        backgroundColor: flashColor,
        opacity: flashProgress,
      }} />
    </>
  )
}
```

---

## `src/remotion/templates/KineticTemplate.tsx`

The top-level composition for the kinetic template. Renders background + all lines.
Only renders the active line's words at any given frame (performance optimization).

```tsx
import { useCurrentFrame, useVideoConfig, Audio } from 'remotion'
import type { LyricLine } from '@/types'
import { KineticLine } from '../components/KineticLine'
import { KineticBackground } from '../components/KineticBackground'

interface KineticTemplateProps {
  lyrics: LyricLine[]
  audioUrl: string
  fontSize?: number
  bgColor?: string
}

export function KineticTemplate({
  lyrics,
  audioUrl,
  fontSize = 80,
  bgColor = '#0a0a0a'
}: KineticTemplateProps) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const currentTime = frame / fps

  // Only render the currently active line — and a brief window after for exit animations
  const EXIT_BUFFER_SECONDS = 0.3
  const visibleLines = lyrics.filter(line =>
    currentTime >= line.startTime &&
    currentTime < (line.endTime + EXIT_BUFFER_SECONDS)
  )

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      {/* Background */}
      <KineticBackground lyrics={lyrics} baseColor={bgColor} />

      {/* Lyric words */}
      {visibleLines.map(line => (
        <KineticLine
          key={line.id}
          line={line}
          fontSize={fontSize}
        />
      ))}

      {/* Audio */}
      <Audio src={audioUrl} />
    </div>
  )
}
```

---

## Update `src/remotion/compositions/LyricVideo.tsx`

Wire the kinetic template into the existing composition switcher:

```tsx
// In LyricVideo.tsx, inside the template switch / conditional:

import { KineticTemplate } from '../templates/KineticTemplate'

// Add this case to the existing template conditional:
{template === 'kinetic' && (
  <KineticTemplate
    lyrics={lyrics}
    audioUrl={audioUrl}
    fontSize={fontSize}
    bgColor={templateConfig.bgColor ?? '#0a0a0a'}
  />
)}
```

---

## Update `src/components/editor/TemplateGrid.tsx`

Add the kinetic template card. It belongs in the `Energetic` and `All` filter buckets.

```ts
// Add to your templates array / config:
{
  id: 'kinetic',
  label: 'Kinetic',
  description: 'Words explode across the screen. Oversized, scattered, alive.',
  tags: ['energetic', 'hype', 'all'],
  preview: KineticPreview,   // see below
}
```

**KineticPreview** — a small CSS-only static mockup for the template card.
Show 3 oversized white words scattered at different angles on black:

```tsx
export function KineticPreview() {
  return (
    <div style={{
      background: '#0a0a0a', width: '100%', height: '100%',
      position: 'relative', overflow: 'hidden', borderRadius: 8
    }}>
      <span style={{
        position: 'absolute', top: '10%', left: '-5%',
        fontFamily: '"Bebas Neue", sans-serif', fontSize: 38, color: '#fff',
        fontWeight: 900, transform: 'rotate(-4deg)', letterSpacing: '-1px'
      }}>ON</span>
      <span style={{
        position: 'absolute', top: '38%', left: '20%',
        fontFamily: '"Bebas Neue", sans-serif', fontSize: 22, color: '#fff',
        fontWeight: 900, opacity: 0.6
      }}>DO</span>
      <span style={{
        position: 'absolute', top: '15%', right: '-4%',
        fontFamily: '"Bebas Neue", sans-serif', fontSize: 38, color: '#fff',
        fontWeight: 900, transform: 'rotate(3deg)', letterSpacing: '-1px'
      }}>LY</span>
    </div>
  )
}
```

---

## Update `src/components/editor/LyricTimingRow.tsx`

When kinetic template is active, show a mood selector per lyric line.
Add a small row of mood chips (Default / Hype / Fire / Soft / Dark) below each line's
text input. Use Framer Motion `whileHover` + `whileTap` on each chip.

```tsx
const MOOD_OPTIONS: { value: LyricMood; label: string; color: string }[] = [
  { value: 'default', label: 'Default', color: '#ffffff' },
  { value: 'hype',    label: 'Hype',    color: '#FF3C00' },
  { value: 'fire',    label: 'Fire',    color: '#FF6B00' },
  { value: 'soft',    label: 'Soft',    color: '#C8B8FF' },
  { value: 'dark',    label: 'Dark',    color: '#888888' },
]
```

Only show mood chips when `template === 'kinetic'` — check from Zustand store.

---

## Fonts — add to `index.html`

Add `Bebas Neue` to the Google Fonts import in the app's `index.html`.
This font is what creates the ultra-condensed oversized letterform look from the references.

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Syne:wght@700;800&family=DM+Sans:wght@400;500&display=swap" rel="stylesheet">
```

---

## Notes for Claude Code

- **Determinism is critical in Remotion.** Never use `Math.random()`, `Date.now()`, or any
  non-deterministic value inside a Remotion composition or any function it calls. Always use
  the seeded pseudo-random from `kineticLayout.ts`. Remotion renders each frame independently
  and any non-determinism will cause flickering.

- **Overflow is intentional.** The kinetic template allows words to be positioned near or
  beyond screen edges. Do NOT add `overflow: hidden` to the word container. The crop is
  part of the aesthetic.

- **`WebkitTextStroke` for depth.** The outline/inner-line effect visible on the reference
  screenshots (particularly the "ON LY" frame and "SETS" frame) is achieved via
  `WebkitTextStroke`. Keep this on all KineticWord instances.

- **`transform` ordering matters in CSS.** Always write transforms in this order:
  `translate → translateX/Y → scale → rotate`. Changing the order produces different visual
  results due to how CSS transform matrices compose.

- **Font loading in Remotion.** Remotion requires fonts to be loaded via `staticFile()` or
  `@remotion/google-fonts` package for reliable rendering during export. Install:
  ```bash
  npm install @remotion/google-fonts
  ```
  Then in `Root.tsx`:
  ```ts
  import { loadFont } from '@remotion/google-fonts/BebasNeue'
  const { fontFamily } = loadFont()
  ```
  Use `fontFamily` from this import inside `KineticWord` instead of a hardcoded string.
  This ensures the font is available during server-side rendering for export.

- **Exit buffer in `KineticTemplate`.** The `EXIT_BUFFER_SECONDS = 0.3` constant keeps the
  previous line's words visible briefly into the next line's window so exit animations
  complete cleanly. If you see words disappearing too abruptly, increase this value slightly.

- **Performance.** Rendering many `absolute` positioned divs per frame is fine for Remotion
  since it's not real-time. Do not optimize prematurely. The `visibleLines` filter in
  `KineticTemplate` is the only optimization needed — it prevents off-screen lines from
  rendering at all.

- **The `KineticBackground` double-div flash pattern** is intentional — two overlapping
  divs with opacity interpolation is simpler and more reliable in Remotion than trying to
  interpolate hex color strings directly.

- **Testing the template.** After wiring everything up, test with a 4–5 word lyric line
  like "I carry all the weight" to verify spatial distribution, stagger timing, and the
  hero word scale logic. Then test a 2-word line ("only you") and a 1-word line ("fire")
  as edge cases.
