"use client"

import { ShareIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toaster"

// Native share sheet when available, otherwise copies the text.
export function ShareButton({ getText }: { getText: () => string }) {
  const share = async () => {
    const text = getText()
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      toast("Copied to clipboard", { description: text })
    } catch {
      toast("Couldn't copy to the clipboard", { description: text })
    }
  }

  return (
    <Button size="lg" onClick={share}>
      <ShareIcon aria-hidden="true" /> Share
    </Button>
  )
}
