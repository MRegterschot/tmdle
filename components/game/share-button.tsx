"use client"

import { useRef, useState } from "react"
import { CopyIcon, ShareIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/toaster"

// execCommand copy still works in in-app browsers and non-secure contexts where the Clipboard API doesn't.
function legacyCopy(text: string) {
  const ta = document.createElement("textarea")
  ta.value = text
  ta.setAttribute("readonly", "")
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none"
  document.body.appendChild(ta)
  ta.select()
  ta.setSelectionRange(0, text.length)
  let ok = false
  try {
    ok = document.execCommand("copy")
  } catch {
    ok = false
  }
  ta.remove()
  return ok
}

// Runs synchronously inside the click so browsers still count it as a user gesture.
async function copyText(text: string) {
  if (legacyCopy(text)) return true
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// Phones get the native share sheet; desktops copy to the clipboard. If both fail, show the text to copy by hand.
export function ShareButton({ getText }: { getText: () => string }) {
  const [manualText, setManualText] = useState<string | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)

  const share = async () => {
    const text = getText()
    const touch = window.matchMedia("(pointer: coarse)").matches
    if (touch && navigator.share && navigator.canShare?.({ text }) !== false) {
      try {
        await navigator.share({ text })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
        // The gesture is used up by now, so don't try the clipboard again
        setManualText(text)
        return
      }
    }
    if (await copyText(text)) {
      toast("Copied to clipboard", { description: "Paste it anywhere." })
    } else {
      setManualText(text)
    }
  }

  const copyManual = async () => {
    if (manualText && (await copyText(manualText))) {
      toast("Copied to clipboard", { description: "Paste it anywhere." })
      setManualText(null)
    } else {
      textarea.current?.select()
    }
  }

  return (
    <>
      <Button size="lg" onClick={share}>
        <ShareIcon aria-hidden="true" /> Share
      </Button>
      <Dialog
        open={manualText !== null}
        onOpenChange={(open) => !open && setManualText(null)}
      >
        <DialogContent>
          <DialogTitle>Share your result</DialogTitle>
          <DialogDescription>
            Your browser blocked copying. Select the text below and copy it.
          </DialogDescription>
          <textarea
            ref={textarea}
            readOnly
            value={manualText ?? ""}
            rows={7}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-4 w-full resize-none rounded-lg border bg-muted p-3 font-mono text-sm"
          />
          <div className="mt-4 flex justify-end">
            <Button onClick={copyManual}>
              <CopyIcon aria-hidden="true" /> Copy
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
