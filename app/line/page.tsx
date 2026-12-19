import type { Metadata } from "next"
import { LineGame } from "@/components/line/line-game"

export const metadata: Metadata = {
  title: "TMdle Line",
  description:
    "Guess today's Trackmania campaign map from its driving line. Six guesses, one shared daily challenge.",
}

export default function LinePage() {
  return (
    <main className="min-h-svh">
      <LineGame />
    </main>
  )
}
