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

interface DialogFreeStartProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function DialogFreeStart({
  open,
  onOpenChange,
}: DialogFreeStartProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            Weekly Runtime Limit Reached
          </DialogTitle>
          <DialogDescription>
            You&apos;ve used all 40 hours of agent runtime for this week.
            Upgrade to a monthly plan for unlimited runtime and additional
            features.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 rounded-md border border-gray-200 p-4 text-sm">
          <p className="text-md font-medium text-gray-800">
            With a monthly plan, you&apos;ll get:
          </p>
          <ul className="flex flex-col gap-2 text-sm text-gray-700">
            <li className="flex flex-row items-center gap-2 font-medium text-gray-900">
              <CheckIcon className="h-4 w-4 stroke-[3]" />
              24/7 uncapped usage
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Deploy unlimited agents
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Unlimited templates
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Advanced analytics
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Lead generation
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Slack Connect priority support
            </li>
          </ul>
        </div>
        <DialogFooter className="mt-4 flex flex-row justify-between">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            size="sm"
          >
            Maybe Later
          </Button>
          <Link
            href="/dashboard/settings?tab=subscription"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            Upgrade Now
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
