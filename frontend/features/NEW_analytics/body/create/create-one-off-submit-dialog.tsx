import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import React from "react"

interface CreateOneOffSubmitDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: () => Promise<void>
  isLoading: boolean
}

export default function CreateOneOffSubmitDialog({
  open,
  onSubmit,
  onOpenChange,
  isLoading,
}: CreateOneOffSubmitDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Create a post</AlertDialogTitle>
          <AlertDialogDescription>Create a post about anything.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          <p>Copy + a cool design.</p>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button loading={isLoading} onClick={onSubmit}>
            Create Post
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
