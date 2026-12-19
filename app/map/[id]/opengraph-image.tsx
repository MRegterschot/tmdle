import { mapOgImage } from "@/lib/og"

export const alt = "Trackmania map thumbnail next to the TMdle logo"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return mapOgImage((await params).id)
}
