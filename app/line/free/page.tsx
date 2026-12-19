import type { Metadata } from "next"
import { FreeGame } from "@/components/line/free-game"

export const metadata: Metadata = {
  title: "TMdle Line Freeplay",
  description:
    "Guess Trackmania campaign maps from their driving lines. Endless maps, six guesses each.",
}

export default function FreePage() {
  return (
    <main className="min-h-svh">
      <FreeGame />
    </main>
  )
}
