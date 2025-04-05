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

export default function FreeUserDialog({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upgrade to Pro</DialogTitle>
          <DialogDescription />
        </DialogHeader>
        Some cool marketing graphic about upgrading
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
