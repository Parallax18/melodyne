import type { UnsplashPhoto } from "@/lib/types"

const UNSPLASH_ACCESS_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY as
  | string
  | undefined

export function hasUnsplashKey(): boolean {
  return !!UNSPLASH_ACCESS_KEY
}

export async function searchPhotos(query: string): Promise<UnsplashPhoto[]> {
  if (!UNSPLASH_ACCESS_KEY) {
    throw new Error("Missing VITE_UNSPLASH_ACCESS_KEY in .env.local")
  }

  const res = await fetch(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=9&orientation=portrait`,
    { headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` } },
  )

  if (!res.ok) throw new Error(`Unsplash API error: ${res.status}`)
  const data = (await res.json()) as { results: UnsplashPhoto[] }
  return data.results
}
