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
import { Clock, Sparkles, CheckCircle2 } from "lucide-react"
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
          <AlertDialogTitle className="flex items-center gap-2">
            <Sparkles className="size-5 text-primary" />
            Generate AI-Powered Post
          </AlertDialogTitle>
          <AlertDialogDescription>
            Your AI persona will create a personalized post based on your instructions.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-start gap-3">
            <div className="rounded-full bg-primary/10 p-2">
              <Clock className="size-4 text-primary" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">Generation Time</p>
              <p className="text-sm text-muted-foreground">
                Typically takes 2-3 minutes to craft the perfect post
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="rounded-full bg-primary/10 p-2">
              <CheckCircle2 className="size-4 text-primary" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">Automatic Publishing</p>
              <p className="text-sm text-muted-foreground">
                Once ready, your post will appear in your feed automatically
              </p>
            </div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium">Pro tip:</span> You can continue using the platform while your post is being generated. We'll notify you when it's ready!
            </p>
          </div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button loading={isLoading} onClick={onSubmit} className="gap-2">
            <Sparkles className="size-4" />
            Start Generating
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
