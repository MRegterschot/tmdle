import { todaysLine } from "@/lib/server/line"

// Reads the database, so it can't be prerendered at build time
export const dynamic = "force-dynamic"

export async function GET() {
  try {
    return Response.json(await todaysLine(), {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (error) {
    console.error("Line puzzle failed:", error)
    return Response.json(
      { error: "Couldn't load today's line. Try again in a minute." },
      { status: 502 }
    )
  }
}
