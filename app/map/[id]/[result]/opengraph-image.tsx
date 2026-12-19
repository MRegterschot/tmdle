import { mapOgImage } from "@/lib/og"
import { parseResult } from "@/lib/share"

export const alt = "Trackmania map thumbnail next to its points per category"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image({
  params,
}: {
  params: Promise<{ id: string; result: string }>
}) {
  const { id, result } = await params
  return mapOgImage(id, parseResult(result))
}
