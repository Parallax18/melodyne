# Melodyne Transcription API — Local FastAPI + Frontend Integration Plan

## Overview
Build a local Python FastAPI server powered by Stable-ts (Whisper) that accepts an audio file
and returns word/segment-level timestamped lyrics. The frontend integrates via React Query,
with a clean loading/error/success UX in the lyrics editor step.

---

## Directory Structure

The API lives as a sibling directory to the frontend, not inside it.

```
melodyne/                        ← monorepo root (create this if not already)
  melodyne-app/                  ← existing React + Vite frontend
  melodyne-api/                  ← NEW: Python FastAPI server
    main.py
    transcribe.py
    models.py
    requirements.txt
    .env.example
    README.md
```

If the current frontend is not already inside a parent folder, create `melodyne/`, move
the frontend into `melodyne/melodyne-app/`, then create `melodyne/melodyne-api/`.

---

## Part 1 — API Server (`melodyne-api/`)

### `requirements.txt`

```
fastapi==0.111.0
uvicorn[standard]==0.29.0
stable-ts==2.17.4
python-multipart==0.0.9
python-dotenv==1.0.1
pydantic==2.7.1
```

### `models.py` — Pydantic response types

```python
from pydantic import BaseModel
from typing import List

class WordTimestamp(BaseModel):
    word: str
    start: float
    end: float

class Segment(BaseModel):
    text: str
    start: float
    end: float
    words: List[WordTimestamp]

class TranscribeResponse(BaseModel):
    segments: List[Segment]
    language: str
    duration: float
```

### `transcribe.py` — Model loading and transcription logic

Keep model loading separate from the route handler so the model is loaded once at startup
and reused across requests. Do NOT load the model inside the endpoint function.

```python
import stable_whisper
from models import TranscribeResponse, Segment, WordTimestamp
from typing import Literal

ModelSize = Literal["tiny", "base", "small", "medium"]

_model = None

def get_model(size: ModelSize = "small"):
    global _model
    if _model is None:
        print(f"[melodyne] Loading Whisper model: {size}...")
        _model = stable_whisper.load_model(size)
        print("[melodyne] Model loaded.")
    return _model


def run_transcription(audio_path: str, model_size: ModelSize = "small") -> TranscribeResponse:
    model = get_model(model_size)

    result = model.transcribe(
        audio_path,
        regroup=True,           # regroups words into natural lyric-sized segments
        word_timestamps=True,   # required for word-level timing
        verbose=False
    )

    segments = []
    for seg in result.segments:
        words = []
        if hasattr(seg, "words") and seg.words:
            for w in seg.words:
                words.append(WordTimestamp(
                    word=w.word.strip(),
                    start=round(w.start, 3),
                    end=round(w.end, 3)
                ))

        segments.append(Segment(
            text=seg.text.strip(),
            start=round(seg.start, 3),
            end=round(seg.end, 3),
            words=words
        ))

    # Estimate duration from last segment end
    duration = segments[-1].end if segments else 0.0

    return TranscribeResponse(
        segments=segments,
        language=result.language or "en",
        duration=duration
    )
```

### `main.py` — FastAPI app and routes

```python
import os
import tempfile
from contextlib import asynccontextmanager

from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from transcribe import run_transcription
from models import TranscribeResponse

load_dotenv()

ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
MODEL_SIZE = os.getenv("MODEL_SIZE", "small")

ALLOWED_EXTENSIONS = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".webm"}
MAX_FILE_SIZE_MB = 50


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Pre-load model at startup so first request isn't slow
    from transcribe import get_model
    get_model(MODEL_SIZE)
    yield


app = FastAPI(
    title="Melodyne Transcription API",
    description="Whisper-powered audio transcription with word-level timestamps",
    version="0.1.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return { "status": "ok", "model": MODEL_SIZE }


@app.post("/transcribe", response_model=TranscribeResponse)
async def transcribe(
    audio: UploadFile = File(...),
    model: str = Query(default=None, description="Override model size for this request")
):
    # Validate file extension
    filename = audio.filename or ""
    ext = os.path.splitext(filename)[-1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    # Read and validate file size
    content = await audio.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > MAX_FILE_SIZE_MB:
        raise HTTPException(
            status_code=413,
            detail=f"File too large ({size_mb:.1f}MB). Max allowed: {MAX_FILE_SIZE_MB}MB."
        )

    # Write to temp file for Whisper
    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        model_size = model or MODEL_SIZE
        result = run_transcription(tmp_path, model_size=model_size)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")
    finally:
        os.unlink(tmp_path)

    return result
```

### `.env.example`

```
MODEL_SIZE=small
ALLOWED_ORIGINS=http://localhost:5173
```

Copy to `.env` before running. `.env` should be gitignored.

### `README.md` — Setup and run instructions

```markdown
## Melodyne API — Local Setup

### Requirements
- Python 3.10+
- ffmpeg installed on your system (required by Whisper)
  - macOS: `brew install ffmpeg`
  - Ubuntu: `sudo apt install ffmpeg`
  - Windows: download from ffmpeg.org and add to PATH

### Setup

cd melodyne-api
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env

### Run

uvicorn main:app --reload --port 8000

Server runs at http://localhost:8000
API docs at http://localhost:8000/docs

### First run note
The first startup downloads the Whisper model (~465MB for 'small').
Subsequent starts load it from cache instantly.
```

---

## Part 2 — Frontend Integration (`melodyne-app/`)

### Install dependencies

```bash
npm install @tanstack/react-query @tanstack/react-query-devtools axios
```

### `src/lib/api.ts` — Axios client

```ts
import axios from "axios"

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:8000",
  timeout: 120_000,   // transcription can take 30–60s on CPU
})
```

### `src/types/index.ts` — Add transcription types (merge with existing types)

```ts
export interface WordTimestamp {
  word: string
  start: number
  end: number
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
```

### `src/hooks/useTranscribe.ts` — React Query mutation

Use a mutation (not a query) since transcription is triggered by user action, not on mount.

```ts
import { useMutation } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import type { TranscriptionResult, LyricLine } from "@/types"
import { nanoid } from "nanoid"

async function transcribeAudio(file: File): Promise<TranscriptionResult> {
  const form = new FormData()
  form.append("audio", file)

  const { data } = await apiClient.post<TranscriptionResult>("/transcribe", form, {
    headers: { "Content-Type": "multipart/form-data" }
  })

  return data
}

// Convert API response → Zustand LyricLine[]
export function segmentsToLyricLines(result: TranscriptionResult): LyricLine[] {
  return result.segments.map(seg => ({
    id: nanoid(),
    text: seg.text,
    startTime: seg.start,
    endTime: seg.end,
    words: seg.words   // keep word-level timestamps for karaoke mode
  }))
}

export function useTranscribe() {
  return useMutation({
    mutationFn: transcribeAudio,
    retry: false,   // don't auto-retry failed transcriptions
  })
}
```

Note: install `nanoid` if not already present: `npm install nanoid`

### Update `src/types/index.ts` — Extend `LyricLine`

Add `words` to `LyricLine` so karaoke mode can use word-level timing:

```ts
export interface LyricLine {
  id: string
  text: string
  startTime: number
  endTime: number
  words?: WordTimestamp[]   // populated when transcribed via API, optional for manual entry
}
```

### `src/main.tsx` — Wrap app with QueryClientProvider

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"

const queryClient = new QueryClient({
  defaultOptions: {
    mutations: { retry: false }
  }
})

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  </React.StrictMode>
)
```

### `src/components/editor/TranscribeButton.tsx` — UI component

This component lives inside the Lyrics step (Step 2). It sits above the manual lyrics
textarea and offers an "Auto-transcribe" path.

```tsx
import { motion, AnimatePresence } from "framer-motion"
import { useTranscribe, segmentsToLyricLines } from "@/hooks/useTranscribe"
import { useProjectStore } from "@/store/useProjectStore"

export function TranscribeButton() {
  const audioFile = useProjectStore(s => s.audioFile)
  const setLyrics = useProjectStore(s => s.setLyrics)
  const { mutate, isPending, isError, error, isSuccess } = useTranscribe()

  function handleTranscribe() {
    if (!audioFile) return
    mutate(audioFile, {
      onSuccess: (result) => {
        const lines = segmentsToLyricLines(result)
        setLyrics(lines)
      }
    })
  }

  return (
    <div style={{ marginBottom: "1.5rem" }}>
      <motion.button
        onClick={handleTranscribe}
        disabled={!audioFile || isPending}
        whileHover={{ scale: audioFile && !isPending ? 1.02 : 1 }}
        whileTap={{ scale: 0.98 }}
        // use your existing dark button styles from shadcn
      >
        {isPending ? "Transcribing..." : "Auto-transcribe audio"}
      </motion.button>

      <AnimatePresence>
        {isPending && (
          <motion.p
            key="loading"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 8 }}
          >
            This can take 30–60 seconds depending on audio length. Hang tight.
          </motion.p>
        )}

        {isError && (
          <motion.p
            key="error"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{ fontSize: 13, color: "var(--color-text-danger)", marginTop: 8 }}
          >
            {(error as any)?.response?.data?.detail ?? "Transcription failed. Is the API running?"}
          </motion.p>
        )}

        {isSuccess && (
          <motion.p
            key="success"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{ fontSize: 13, color: "var(--color-text-success)", marginTop: 8 }}
          >
            Lyrics synced. Review and edit below before continuing.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
```

### `src/components/editor/LyricsEditor.tsx` — Update to include TranscribeButton

In the existing LyricsEditor (Step 2), add `<TranscribeButton />` at the top of the panel,
above the textarea. The flow is:

1. User lands on Step 2
2. They see the `<TranscribeButton />` — if audio is uploaded, button is active
3. On success, lyrics textarea populates with transcribed + timed lines
4. User can manually edit any line's text, start time, or end time
5. Transcription result also populates `words` on each line for karaoke rendering

### `src/components/editor/LyricTimingRow.tsx` — Sync indicator

Each lyric line row should display a subtle timing badge showing `start → end` so the user
can visually verify sync accuracy. When a line is playing (based on current audio position),
highlight the row with a warm amber left border using Framer Motion `animate`.

### `.env.local` in `melodyne-app/`

```
VITE_API_URL=http://localhost:8000
```

---

## Part 3 — Sync Fix in Remotion

The transcription result gives precise `start` and `end` per segment. Use these directly
in the Remotion composition to drive lyric timing.

### `src/remotion/hooks/useAudioSync.ts`

```ts
import { useCurrentFrame, useVideoConfig } from "remotion"
import type { LyricLine } from "@/types"

export function useActiveLyric(lyrics: LyricLine[]): LyricLine | null {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const currentTime = frame / fps   // convert frame → seconds

  return lyrics.find(
    line => currentTime >= line.startTime && currentTime < line.endTime
  ) ?? null
}
```

Use `useActiveLyric` inside `LyricRenderer.tsx` instead of any previous index-based approach.
This ensures lyric display is always driven by real timestamps, not frame approximations.

---

## Implementation Order for Claude Code

1. Create `melodyne-api/` directory with all Python files
2. Verify `ffmpeg` is available (print instructions if not)
3. Install Python deps and run `uvicorn main:app --reload --port 8000`
4. Hit `GET /health` to confirm server is up
5. Test `POST /transcribe` via the auto-generated docs at `/docs` with a sample audio file
6. On frontend: install `@tanstack/react-query`, `axios`, `nanoid`
7. Add `QueryClientProvider` to `main.tsx`
8. Create `src/lib/api.ts`, `src/hooks/useTranscribe.ts`
9. Add `VITE_API_URL` to `.env.local`
10. Build `TranscribeButton` component and wire into `LyricsEditor`
11. Update `LyricLine` type to include `words`
12. Update `useAudioSync.ts` in Remotion to use timestamp-based active lyric detection
13. Verify end-to-end: upload audio → transcribe → lyrics populate → preview syncs correctly

---

## Notes for Claude Code

- The Python venv must be activated before running uvicorn — add this to the README clearly
- `stable-ts` requires `ffmpeg` as a system binary, not a Python package — this is a common
  gotcha, make sure the README makes this very clear with install commands per OS
- The model downloads to `~/.cache/whisper/` on first run — this is expected, not a bug
- `MODEL_SIZE=small` is the recommended default. `tiny` can be used for faster dev iteration
  but sync accuracy drops noticeably on music vocals
- On the frontend, the transcription mutation timeout is set to 120s — do not reduce this,
  CPU transcription of a 3-minute song on `small` can take 45–90 seconds
- The `words` array on each `LyricLine` is what powers karaoke mode word-highlighting —
  make sure `segmentsToLyricLines` correctly maps it through and Zustand stores it
- CORS is open (`allow_origins=["*"]`) for local dev — this is intentional and safe locally
- Do not use `async def` for the transcription call inside FastAPI — stable-ts is synchronous
  and blocking. Use a thread pool executor if you want to keep the event loop free:
  ```python
  import asyncio
  from concurrent.futures import ThreadPoolExecutor
  executor = ThreadPoolExecutor(max_workers=1)

  @app.post("/transcribe")
  async def transcribe(audio: UploadFile = File(...)):
      # ... file handling ...
      loop = asyncio.get_event_loop()
      result = await loop.run_in_executor(executor, run_transcription, tmp_path, MODEL_SIZE)
      return result
  ```
  This keeps FastAPI responsive while Whisper runs on a background thread.
