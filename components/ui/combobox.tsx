"use client"

import {
  Combobox,
  ComboboxContent as UIContent,
  ComboboxEmpty as UIEmpty,
  ComboboxInput as UIInput,
  ComboboxItem as UIItem,
  ComboboxLabel,
  ComboboxList as UIList,
} from "@ui-sdk/react/combobox"
import { cn } from "@/lib/utils"

function ComboboxInput({
  className,
  ...props
}: React.ComponentProps<typeof UIInput>) {
  return (
    <UIInput
      className={cn(
        "h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

function ComboboxContent({
  className,
  ...props
}: React.ComponentProps<typeof UIContent>) {
  return (
    <UIContent
      sideOffset={6}
      collisionPadding={16}
      className={cn(
        "z-50 w-(--anchor-width) max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg outline-none [--list-height:var(--available-height)] data-[presentation=sheet]:flex data-[presentation=sheet]:h-[70dvh] data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-none data-[presentation=sheet]:flex-col data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:[&_[role=listbox]]:max-h-none data-[presentation=sheet]:[&_[role=listbox]]:min-h-0 data-[presentation=sheet]:[&_[role=listbox]]:flex-1",
        className
      )}
      {...props}
    />
  )
}

function ComboboxList({
  className,
  ...props
}: React.ComponentProps<typeof UIList>) {
  return (
    <UIList
      className={cn(
        "max-h-[min(320px,var(--list-height))] overflow-y-auto overscroll-contain p-1",
        className
      )}
      {...props}
    />
  )
}

function ComboboxItem({
  className,
  ...props
}: React.ComponentProps<typeof UIItem>) {
  return (
    <UIItem
      className={cn(
        "flex min-h-11 cursor-default items-center rounded-md px-3 py-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

function ComboboxEmpty({
  className,
  ...props
}: React.ComponentProps<typeof UIEmpty>) {
  return (
    <UIEmpty
      className={cn("p-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
  ComboboxLabel,
}
