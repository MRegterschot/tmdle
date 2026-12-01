import {
  Tooltip as UITooltip,
  TooltipContent as UITooltipContent,
  TooltipTrigger,
} from "@ui-sdk/react/tooltip"
import { cn } from "@/lib/utils"

function Tooltip({ ...props }: React.ComponentProps<typeof UITooltip>) {
  return <UITooltip {...props} />
}

function TooltipContent({
  className,
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof UITooltipContent>) {
  return (
    <UITooltipContent
      sideOffset={sideOffset}
      className={cn(
        "z-50 origin-(--transform-origin) rounded-md bg-foreground px-2 py-1 text-xs text-background transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  )
}

export { Tooltip, TooltipContent, TooltipTrigger }
