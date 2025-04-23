"use client"

import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { ReactNode, useState } from "react"

export default function RejectDialog({
  children,
  handleReject,
}: {
  children: ReactNode
  handleReject: ({ reason }: { reason: string }) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [reason, setReason] = useState("")

  const handleSubmit = () => {
    handleReject({ reason })
    setIsOpen(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject Action</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          This action will be rejected and removed from the feed. Please provide
          a reason for rejecting the action.
        </DialogDescription>
        <div className="flex flex-col gap-2">
          <Textarea
            placeholder="Enter a reason for rejecting the action"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" type="button" size="sm">
              Cancel
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            type="submit"
            onClick={handleSubmit}
            size="sm"
          >
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
