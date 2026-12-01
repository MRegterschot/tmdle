import {
  Meter as UIMeter,
  MeterIndicator,
  MeterLabel,
  MeterTrack,
  MeterValue,
} from "@ui-sdk/react/meter"
import { cn } from "@/lib/utils"

type MeterProps = Omit<React.ComponentProps<typeof UIMeter>, "children"> & {
  label?: React.ReactNode
  showValue?: boolean
  className?: string
  indicatorClassName?: string
}

function Meter({
  value,
  max = 100,
  label,
  showValue = false,
  className,
  indicatorClassName,
  ...props
}: MeterProps) {
  return (
    <UIMeter
      value={value}
      max={max}
      className={cn("space-y-2", className)}
      {...props}
    >
      {(label || showValue) && (
        <div className="flex items-center justify-between gap-2">
          {label ? <MeterLabel>{label}</MeterLabel> : <span />}
          {showValue && <MeterValue />}
        </div>
      )}
      <MeterTrack className="h-2 overflow-hidden rounded-full bg-muted">
        <MeterIndicator
          className={cn(
            "h-full rounded-full bg-primary transition-[width]",
            indicatorClassName
          )}
        />
      </MeterTrack>
    </UIMeter>
  )
}

export { Meter }
