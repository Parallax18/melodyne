# Melodyne — Build Plan for Claude Code

## Overview
A frontend-only web app that lets creators upload audio, write lyrics, pick a visual template, and export a synced lyric video. No backend. All processing happens in the browser.

**Stack**: React + Vite + TypeScript + shadcn/ui + React Router + Zustand + Framer Motion + Remotion

---

## Aesthetic Direction
Dark, cinematic, and editorial. Think a music studio meets a design tool.
- Background: near-black (`#0a0a0a`) with subtle grain texture via CSS
- Accent: warm amber/gold (`#e8b84b`) as primary action color
- Secondary accent: muted coral for destructive/warning states
- Typography: `Syne` (display/headings) + `DM Sans` (body/UI). Load from Google Fonts.
- Motion: Framer Motion throughout — page transitions, step reveals, micro-interactions on every interactive element
- No white backgrounds anywhere. Surfaces use dark grays (`#111`, `#161616`, `#1e1e1e`)
- Glassmorphism only for overlays/modals: `backdrop-filter: blur(12px)` with `rgba(255,255,255,0.04)` bg

---

## Routes (React Router)

```
/                   → Landing / Home
/create             → Main editor (multi-step wizard)
/preview            → Full-screen video preview + export
```

---

## App State (Zustand)

Single store: `useProjectStore`

```ts
interface ProjectState {
  // Audio
  audioFile: File | null
  audioUrl: string | null
  audioDuration: number
  trimStart: number
  trimEnd: number

  // Lyrics
  lyrics: LyricLine[]       // { id, text, startTime, endTime }
  displayMode: LyricDisplayMode  // 'subtitle' | 'karaoke' | 'stacked' | 'fade'

  // Style
  fontFamily: string
  fontSize: number
  fontColor: string
  template: TemplateId
  templateConfig: Record<string, any>   // bg color, gradient stops, image url, etc

  // Export
  resolution: VideoResolution  // '1080x1920' | '1080x1080' | '1920x1080'

  // Actions
  setAudio: (file: File) => void
  setTrim: (start: number, end: number) => void
  setLyrics: (lines: LyricLine[]) => void
  updateLyricLine: (id: string, changes: Partial<LyricLine>) => void
  setTemplate: (id: TemplateId, config?: Record<string, any>) => void
  setStyle: (style: Partial<StyleState>) => void
  setResolution: (r: VideoResolution) => void
}
```

---

## Step-by-Step Editor (`/create`)

Implement as a left sidebar progress stepper with animated content panels on the right. Each step uses `AnimatePresence` + `motion.div` with slide + fade transitions.

### Step 1 — Audio Upload
- Large drag-and-drop zone with dashed animated border (CSS keyframe dash animation)
- Accept: `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`
- On upload: generate `audioUrl` via `URL.createObjectURL()`
- Show waveform using **WaveSurfer.js** (`wavesurfer.js` npm package)
- Trim controls: two draggable handles on the waveform for start/end. Use WaveSurfer regions plugin.
- Display: filename, duration, trimmed duration
- Play/pause button with animated icon transition

### Step 2 — Lyrics Input
- Large textarea for raw lyric input (paste full song lyrics)
- "Auto-split lines" button — splits on newline into `LyricLine[]` with evenly distributed timestamps as default
- Manual timing mode: click a line → set start/end time via number inputs or by pressing spacebar while audio plays (a basic "tap to time" UX)
- Display mode selector (see Lyric Display Modes below)
- Animated line-by-line preview of parsed lyrics as user types

### Step 3 — Template & Style
- Template grid (3 columns, animated hover scale with Framer Motion)
- Filter chips at top: `All` `Minimal` `Melancholy` `Energetic` `Aesthetic`
- Each template card shows a live mini-preview (small canvas or CSS mock)

**Templates to implement:**
1. `solid-dark` — Pure black bg, centered white text. Clean and classic.
2. `solid-color` — User picks any solid bg color via color picker. Text color auto-contrasts.
3. `gradient` — Two-stop gradient bg (user picks both colors + direction)
4. `image-bg` — Unsplash integration. User types a keyword → fetch 9 photos via Unsplash API (use the free public access key from env). User picks one. Text renders on top with a dark overlay.
5. `stickman-melancholy` — An animated SVG stickman that sits, walks, or sways in the bottom corner of the video. Dark moody bg. This is the signature template.

**Style controls (shown after template picked):**
- Font family: dropdown with 6 curated options (`Syne`, `Playfair Display`, `Space Mono`, `DM Serif Display`, `Inter`, `Bebas Neue`)
- Font size: slider (16px–72px)
- Font color: color picker (with preset swatches: white, cream, gold, soft pink)
- Text alignment: left / center / right toggle

### Step 4 — Resolution
- Three big cards with visual aspect ratio illustrations:
  - `9:16` — 1080×1920 (TikTok / Reels / Shorts)
  - `1:1` — 1080×1080 (Instagram post)
  - `16:9` — 1920×1080 (YouTube / desktop)
- Animated selection highlight using Framer Motion `layoutId`

---

## Lyric Display Modes

These control how text appears on the video:

| Mode | Behavior |
|------|----------|
| `subtitle` | One or two lines appear at bottom, fade in/out like movie subtitles |
| `karaoke` | Current line highlighted (amber), previous lines dim, word-by-word color fill as time progresses |
| `stacked` | Last 3 lines stack vertically with fade-out on oldest |
| `fade` | Full-screen centered line, crossfades to next (cinematic, editorial) |

---

## Video Preview (`/preview`)

Use **Remotion** for the actual video composition.

### Setup
```bash
npm install remotion @remotion/player @remotion/renderer
```

Use `@remotion/player` (the `<Player>` component) for in-browser preview. This renders the Remotion composition live inside the React app without needing a server.

### Remotion Composition Structure

```
src/
  remotion/
    Root.tsx              # registerRoot() entry
    compositions/
      LyricVideo.tsx       # main composition — reads from props
    components/
      LyricRenderer.tsx    # handles display modes
      BackgroundLayer.tsx  # renders the selected template bg
      StickmanAnimation.tsx # SVG stickman for melancholy template
    hooks/
      useAudioSync.ts      # maps currentFrame → active lyric line
```

**`LyricVideo.tsx`** receives all project state as Remotion input props:
```ts
interface LyricVideoProps {
  audioUrl: string
  lyrics: LyricLine[]
  displayMode: LyricDisplayMode
  fontFamily: string
  fontSize: number
  fontColor: string
  template: TemplateId
  templateConfig: Record<string, any>
  durationInFrames: number
  fps: number  // 30
  width: number
  height: number
}
```

Use `useCurrentFrame()` and `useVideoConfig()` from Remotion inside the composition. Use `interpolate()` and `spring()` for all text animations.

### Preview Page Layout
- Full-screen dark layout
- Left: `<Player>` component filling most of the viewport at the target aspect ratio
- Right sidebar: compact summary of settings + action buttons
- "Re-edit" button → back to `/create` preserving state
- "Export Video" button → triggers Remotion render

### Export
Remotion's `@remotion/renderer` can run in-browser via WebAssembly (check `@remotion/renderer` docs for browser rendering). If browser rendering isn't viable yet, fall back to: bundle the Remotion composition and use `renderMedia()` in a Web Worker to avoid blocking the UI. Show a progress bar using Remotion's `onProgress` callback.

Output: `.mp4` file. Trigger download via `URL.createObjectURL()` on the rendered blob.

---

## Stickman Melancholy Template

Implement as an SVG animation component inside Remotion. The stickman should:
- Sit in bottom-left corner, knees up, head slightly bowed
- Subtly breathe (chest scale oscillation)
- Occasionally look up when a new lyric line comes in (head rotation)
- Rain particles falling in background (small SVG lines animated with `interpolate`)

Use Remotion's `useCurrentFrame()` with `interpolate()` to drive all SVG attribute values. No CSS animations inside Remotion — everything frame-based.

---

## Unsplash Integration

```ts
// src/lib/unsplash.ts
const UNSPLASH_ACCESS_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY

export async function searchPhotos(query: string): Promise<UnsplashPhoto[]> {
  const res = await fetch(
    `https://api.unsplash.com/search/photos?query=${query}&per_page=9&orientation=portrait`,
    { headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` } }
  )
  return res.json().then(d => d.results)
}
```

User needs to add `VITE_UNSPLASH_ACCESS_KEY` to `.env.local`. Add a note in the UI if key is missing.

---

## File Structure

```
src/
  components/
    ui/               # shadcn components
    editor/
      AudioUploader.tsx
      WaveformTrimmer.tsx
      LyricsEditor.tsx
      LyricTimingRow.tsx
      TemplateGrid.tsx
      TemplateCard.tsx
      StyleControls.tsx
      ResolutionPicker.tsx
    layout/
      StepSidebar.tsx
      StepPanel.tsx
  pages/
    Home.tsx
    Create.tsx
    Preview.tsx
  remotion/
    Root.tsx
    compositions/LyricVideo.tsx
    components/
      BackgroundLayer.tsx
      LyricRenderer.tsx
      StickmanAnimation.tsx
    hooks/useAudioSync.ts
  store/
    useProjectStore.ts
  lib/
    unsplash.ts
    audioUtils.ts     # trim audio, get duration
    exportUtils.ts    # trigger download
  types/
    index.ts          # LyricLine, TemplateId, LyricDisplayMode, VideoResolution
```

---

## Key Dependencies to Install

```bash
npm install remotion @remotion/player @remotion/renderer
npm install wavesurfer.js
npm install zustand
npm install framer-motion
npm install @radix-ui/react-slider @radix-ui/react-select  # via shadcn
npm install react-colorful   # color picker
npm install react-router-dom
```

---

## Implementation Order (suggested)

1. Set up routing, Zustand store, and type definitions
2. Build the step layout shell (sidebar + animated panels)
3. Step 1: Audio upload + WaveSurfer waveform + trim handles
4. Step 2: Lyrics textarea + line parser + timing inputs
5. Step 3: Template grid + style controls + Unsplash fetch
6. Step 4: Resolution picker
7. Wire up Remotion `<Player>` with a basic composition
8. Implement each template's `BackgroundLayer`
9. Implement each `LyricRenderer` display mode with Remotion animations
10. Build the stickman SVG animation
11. Preview page layout
12. Export / render pipeline
13. Polish: transitions, micro-interactions, empty states, loading states

---

## Notes for Claude Code

- All Framer Motion animations should feel deliberate — use `spring` physics (stiffness ~300, damping ~30) not linear easings for UI elements
- Remotion compositions must NOT use React hooks that rely on browser APIs (localStorage, etc.) — keep composition components pure and prop-driven
- WaveSurfer must be initialized after the audio element is mounted — use `useEffect` with a ref
- The Remotion `<Player>` component and the actual audio playback in the editor are separate — they don't need to be in sync until the preview page
- Use `motion.div` with `layoutId` for template selection highlight to get the smooth shared-layout animation
- All color pickers should use `react-colorful` (lightweight, no dependencies)
- Keep the stickman SVG self-contained in `StickmanAnimation.tsx` with all paths hardcoded — no external SVG files
