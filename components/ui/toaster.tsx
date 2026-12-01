"use client"

import {
  Toast,
  ToastAction,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from "@ui-sdk/react/toast"

const toast = createToaster()

function Toaster() {
  return (
    <ToastRegion
      toaster={toast}
      side="bottom"
      align="end"
      className="fixed right-4 bottom-4 z-[100] w-[356px] max-w-[calc(100vw-2rem)]"
    >
      {(item) => (
        <Toast className="absolute inset-x-0 bottom-0 w-full overflow-hidden rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg transition-[translate,scale,opacity,height] duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0">
          <div className="space-y-1">
            <ToastTitle className="text-sm font-semibold" />
            <ToastDescription className="text-sm text-muted-foreground" />
          </div>
          {item.action && (
            <ToastAction className="mt-3 text-sm font-medium text-primary underline-offset-4 hover:underline" />
          )}
        </Toast>
      )}
    </ToastRegion>
  )
}

export { Toaster, toast }
