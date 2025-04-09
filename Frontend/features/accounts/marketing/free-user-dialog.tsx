import { Button, buttonVariants } from "@/components/ui/button"
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Dialog } from "@/components/ui/dialog"
import { CheckIcon } from "lucide-react"
import Link from "next/link"
import React from "react"

export default function FreeUserDialog({
  children,
  title,
  message,
}: {
  children: React.ReactNode
  title: string
  message: string
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{message}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 rounded-md border p-4 text-sm">
          <p className="text-md text-foreground-secondary font-medium">
            With our Basic plan, you&apos;ll get:
          </p>
          <ul className="text-muted-foreground flex flex-col gap-2 text-sm">
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Deploy up to 1 agent
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Run agents 9am-5pm
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Unlimited templates
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Advanced analytics
            </li>
          </ul>
        </div>
        <div className="flex flex-col gap-3 rounded-md border p-4 text-sm">
          <p className="text-md text-foreground-secondary font-medium">
            With our Growth plan, you&apos;ll get:
          </p>
          <ul className="text-muted-foreground flex flex-col gap-2 text-sm">
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              24/7 uncapped usage
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Deploy up to 5 agents
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Unlimited templates
            </li>
            <li className="flex flex-row items-center gap-2">
              <CheckIcon className="h-4 w-4" />
              Lead generation
            </li>
          </ul>
        </div>
        <DialogFooter className="mt-4 flex flex-row justify-between">
          <DialogClose asChild>
            <Button variant="outline" size="sm">
              Maybe Later
            </Button>
          </DialogClose>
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
