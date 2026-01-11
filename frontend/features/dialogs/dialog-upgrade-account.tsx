import { Button, buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CheckIcon } from "lucide-react"
import Link from "next/link"

interface DialogUpgradeAccountProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  featureName: string
}

export default function DialogUpgradeAccount({
  open,
  onOpenChange,
  featureName,
}: DialogUpgradeAccountProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Upgrade Required</DialogTitle>
          <DialogDescription>
            {featureName} is not available on the engagement-only plan. Upgrade to a full access
            plan to unlock this feature and more.
          </DialogDescription>
        </DialogHeader>
        <div className="border-border bg-muted/50 flex flex-col gap-3 rounded-md border p-4 text-sm">
          <p className="text-md text-foreground font-medium">Upgrade to unlock these features:</p>
          <ul className="text-foreground flex flex-col gap-2 text-sm">
            <li className="text-foreground flex flex-row items-center gap-2 font-medium">
              <CheckIcon className="h-4 w-4 stroke-[3]" />
              Create posts, articles, and images
            </li>
            <li className="text-foreground flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Quoting
            </li>
            <li className="text-foreground flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Reposting
            </li>
            <li className="text-foreground flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              AutoCalendar
            </li>
            <li className="text-foreground flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Direct messaging (DMs)
            </li>
          </ul>
        </div>
        <DialogFooter className="mt-4 flex flex-row justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)} size="sm">
            Maybe Later
          </Button>
          <Link
            href="/dashboard/settings/subscription"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            Upgrade Now
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
