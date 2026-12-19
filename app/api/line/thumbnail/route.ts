import { type NextRequest } from "next/server"

import { checkGuesses } from "@/lib/server/line"
import { getStore } from "@/lib/server/store"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const checked = checkGuesses({
    date: searchParams.get("date"),
    id: searchParams.get("id"),
    guesses: searchParams.get("guesses")?.split(",").filter(Boolean),
    gaveUp: searchParams.has("gaveUp"),
  })
  const kind = checked?.progress.hints.thumbnail
  const image = kind && getStore().getLineThumbnails(checked.ref)?.[kind]
  if (!image) return new Response(null, { status: 404 })
  return new Response(image, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=86400",
    },
  })
}
