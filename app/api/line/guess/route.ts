import { checkGuesses } from "@/lib/server/line"

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const checked = checkGuesses(body?.date, body?.guesses)
  if (!checked)
    return Response.json({ error: "Invalid guess" }, { status: 400 })
  return Response.json(checked.progress, {
    headers: { "Cache-Control": "no-store" },
  })
}
