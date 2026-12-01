import {
  Dialog as UIDialog,
  DialogBackdrop as UIDialogBackdrop,
  DialogClose as UIDialogClose,
  DialogContent as UIDialogContent,
  DialogDescription as UIDialogDescription,
  DialogTitle as UIDialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog"
import { XIcon } from "lucide-react"
import { cn } from "@/lib/utils"

function Dialog(props: React.ComponentProps<typeof UIDialog>) {
  return <UIDialog {...props} />
}

function DialogBackdrop({
  className,
  ...props
}: React.ComponentProps<typeof UIDialogBackdrop>) {
  return (
    <UIDialogBackdrop
      className={cn(
        "fixed inset-0 z-50 bg-black/50 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  )
}

type DialogContentProps = React.ComponentProps<typeof UIDialogContent> & {
  showClose?: boolean
}

function DialogContent({
  className,
  children,
  showClose = true,
  ...props
}: DialogContentProps) {
  return (
    <>
      <DialogBackdrop />
      <UIDialogContent
        className={cn(
          "fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-popover p-6 text-popover-foreground shadow-lg transition-[opacity,scale] duration-200 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
          className
        )}
        {...props}
      >
        {(state) => (
          <>
            {showClose && (
              <UIDialogClose
                aria-label="Close"
                className="absolute top-4 right-4 rounded-sm p-1 text-muted-foreground opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </UIDialogClose>
            )}
            {typeof children === "function" ? children(state) : children}
          </>
        )}
      </UIDialogContent>
    </>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof UIDialogTitle>) {
  return (
    <UIDialogTitle
      className={cn(
        "text-lg leading-none font-semibold tracking-tight",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof UIDialogDescription>) {
  return (
    <UIDialogDescription
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function DialogClose({
  className,
  ...props
}: React.ComponentProps<typeof UIDialogClose>) {
  return <UIDialogClose className={cn(className)} {...props} />
}

export {
  Dialog,
  DialogTrigger,
  DialogBackdrop,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
}
