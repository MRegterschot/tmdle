import {
  SegmentedControl as UISegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem as UISegmentedControlItem,
} from "@ui-sdk/react/segmented-control"

import { cn } from "@/lib/utils"

function SegmentedControl({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof UISegmentedControl>, "children"> & {
  children?: React.ReactNode
}) {
  return (
    <UISegmentedControl
      className={cn(
        "relative inline-flex items-center rounded-lg bg-muted p-1",
        className
      )}
      {...props}
    >
      <SegmentedControlIndicator className="absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-md bg-background shadow-sm transition-[left,width] duration-200 not-data-visible:hidden motion-reduce:transition-none" />
      {children}
    </UISegmentedControl>
  )
}

function SegmentedControlItem({
  className,
  ...props
}: React.ComponentProps<typeof UISegmentedControlItem>) {
  return (
    <UISegmentedControlItem
      className={cn(
        "relative z-10 inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring data-checked:text-foreground [&_svg]:size-4",
        className
      )}
      {...props}
    />
  )
}

export { SegmentedControl, SegmentedControlItem }
