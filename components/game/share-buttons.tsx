"use client"

import { ShareIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toaster"

function DiscordIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.37-.44.86-.6 1.24a18.3 18.3 0 0 0-5.5 0 12.6 12.6 0 0 0-.61-1.24.08.08 0 0 0-.08-.04 19.7 19.7 0 0 0-4.89 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 6 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.23-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1 0-.13l.37-.29a.07.07 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.07 0a.07.07 0 0 1 .08 0l.37.3a.08.08 0 0 1 0 .13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.1c.36.7.78 1.37 1.23 2a.08.08 0 0 0 .08.03 19.8 19.8 0 0 0 6-3.03.08.08 0 0 0 .04-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.15-1.09-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42Z" />
    </svg>
  )
}

async function copy(text: string, title: string, description: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast(title, { description })
  } catch {
    toast("Couldn't copy to the clipboard", { description: text })
  }
}

// Native share sheet when available, plus a Discord-formatted copy.
export function ShareButtons({
  getText,
}: {
  getText: (discord: boolean) => string
}) {
  const share = async () => {
    const text = getText(false)
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }
    await copy(text, "Copied to clipboard", text)
  }

  return (
    <>
      <Button
        size="lg"
        className="bg-[#5865F2] text-white hover:bg-[#4752c4]"
        onClick={() =>
          copy(getText(true), "Copied for Discord", "Paste it in any channel.")
        }
      >
        <DiscordIcon className="size-4" /> Share on Discord
      </Button>
      <Button size="lg" variant="outline" onClick={share}>
        <ShareIcon aria-hidden="true" /> Share
      </Button>
    </>
  )
}
