import { ogImage } from "@/lib/og"
import { fetchThumbnail, parseMapId } from "@/lib/tmx"

export const alt = "Trackmania map thumbnail next to the TMdle logo"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const id = parseMapId((await params).id)
  const thumbnail = id ? await fetchThumbnail(id) : null
  if (thumbnail) return ogImage(thumbnail)
  // Short cache, so a TMX hiccup doesn't stick
  return ogImage(undefined, {
    headers: { "Cache-Control": "public, max-age=60" },
  })
}
