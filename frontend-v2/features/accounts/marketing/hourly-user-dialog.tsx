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
import Link from "next/link"
import React from "react"

export default function HourlyUserDialog({
  children,
  message,
}: {
  children: React.ReactNode
  message: string
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upgrade to Pro</DialogTitle>
          <DialogDescription />
        </DialogHeader>
        <span>{message}</span>
        <span>
          The above message is passed in, this will be standard marketing about
          upgrading from hourly to monthly
        </span>
        <DialogFooter>
          <div className="flex items-center justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Link
              href="/dashboard/settings?tab=subscription"
              className={buttonVariants()}
            >
              Upgrade
            </Link>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
