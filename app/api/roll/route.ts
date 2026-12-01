import { fetchRandomMap } from "@/lib/tmx"

// Proxies TMX so the browser doesn't need CORS and we can set a User-Agent.
export async function GET() {
  try {
    const map = await fetchRandomMap()
    return Response.json(map, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return Response.json({ error: message }, { status: 502 })
  }
}
