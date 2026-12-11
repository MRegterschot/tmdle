"use client"

import { useSyncExternalStore } from "react"
import { Volume2Icon, VolumeXIcon } from "lucide-react"

import { mutedStore, setMuted } from "@/lib/sounds"
import { Button } from "@/components/ui/button"

export function SoundButton() {
  const muted = useSyncExternalStore(
    mutedStore.subscribe,
    mutedStore.getSnapshot,
    mutedStore.getServerSnapshot
  )
  const label = muted ? "Unmute sounds" : "Mute sounds"
  const Icon = muted ? VolumeXIcon : Volume2Icon
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={label}
      title={label}
      onClick={() => setMuted(!muted)}
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}
