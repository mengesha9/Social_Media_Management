"use client"

import { Button } from "@/components/new-dashboard/ui/button"
import { DropdownMenuItem } from "@/components/new-dashboard/ui/dropdown-menu"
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
import { Trash2Icon } from "lucide-react"
import { useState } from "react"

export default function DeleteAction({ onDelete }: { onDelete: () => void }) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  return (
    <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
      <DialogTrigger asChild>
        <DropdownMenuItem
          onClick={(e) => {
            e.preventDefault()
            setShowDeleteDialog(true)
          }}
          className="flex items-center gap-2 text-red-500 focus:bg-red-500/5 focus:text-red-600"
        >
          <Trash2Icon className="w-4 h-4" />
          Delete
        </DropdownMenuItem>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Agent</DialogTitle>
          <DialogDescription>
            This action cannot be undone. This will permanently delete the agent
            and all associated data.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" size="sm">
              Cancel
            </Button>
          </DialogClose>
          <Button variant="destructive" size="sm" onClick={onDelete}>
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
