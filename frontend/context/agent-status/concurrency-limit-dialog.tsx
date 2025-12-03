import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogContent,
  DialogDescription,
} from "@/components/ui/dialog"
import { useBilling } from "@flowglad/react"

interface ConcurrencyLimitDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function ConcurrencyLimitDialog({
  open,
  onOpenChange,
}: ConcurrencyLimitDialogProps) {
  const { currentSubscriptions } = useBilling()

  // TODO: make this once payments make sense

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Concurrency Limit Reached</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          You have reached the concurrency limit for your current plan. Please upgrade to a higher
          plan to continue.
        </DialogDescription>
      </DialogContent>
    </Dialog>
  )
}
