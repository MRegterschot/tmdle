"use client"

import { useState } from "react"
import { searchLabel, type MapOption } from "@/lib/line"
import { Button } from "@/components/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
} from "@/components/ui/combobox"

// Ignores case and accents
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

export function GuessInput({
  options,
  guesses,
  disabled,
  onGuess,
}: {
  options: MapOption[]
  guesses: string[]
  disabled: boolean
  onGuess: (uid: string) => Promise<boolean>
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const available = options.filter((option) => !guesses.includes(option.uid))
  const words = plain(query).trim().split(/\s+/)
  const matches = available
    .filter((option) => {
      const text = plain(`${option.name} ${option.campaign}`)
      const parts = text.split(/\s+/)
      // Numbers must start or end a word: "02" is also in every 2020 and 2022
      return words.every((word) =>
        /^\d+$/.test(word)
          ? parts.some((part) => part.startsWith(word) || part.endsWith(word))
          : text.includes(word)
      )
    })
    .slice(0, 50)
  const valid = selected && available.some((option) => option.uid === selected)
  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <Combobox<string>
          value={selected}
          onValueChange={setSelected}
          query={query}
          onQueryChange={setQuery}
          filter={false}
          disabled={disabled}
          presentation="auto"
          itemToLabel={(uid) =>
            options.find((option) => option.uid === uid)?.name ?? uid
          }
        >
          <ComboboxLabel className="mb-2 block text-sm font-medium">
            Map
          </ComboboxLabel>
          <ComboboxInput placeholder="Search map or season…" />
          <ComboboxContent>
            <ComboboxEmpty>No matching maps.</ComboboxEmpty>
            <ComboboxList>
              {matches.map((option) => (
                <ComboboxItem
                  key={option.uid}
                  value={option.uid}
                  label={option.name}
                >
                  <span>
                    {option.name}
                    <span className="ml-2 text-xs text-muted-foreground">
                      {searchLabel(option)}
                    </span>
                  </span>
                </ComboboxItem>
              ))}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>
      <Button
        className="h-11"
        disabled={disabled || !valid}
        onClick={async () => {
          if (selected && (await onGuess(selected))) {
            setSelected(null)
            setQuery("")
          }
        }}
      >
        {disabled ? "Checking…" : "Guess"}
      </Button>
    </div>
  )
}
