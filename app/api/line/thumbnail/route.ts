import { type NextRequest } from "next/server"

import { checkGuesses } from "@/lib/server/line"
import { getStore } from "@/lib/server/store"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const date = searchParams.get("date")
  const guesses = searchParams.get("guesses")?.split(",").filter(Boolean)
  const kind = checkGuesses(date, guesses)?.progress.hints.thumbnail
  const image = date && kind && getStore().getLineThumbnail(date, kind)
  if (!image) return new Response(null, { status: 404 })
  return new Response(image, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=86400",
    },
  })
}
