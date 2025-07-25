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
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import React, { useState, useEffect } from "react"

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
  const [dontShowAgain, setDontShowAgain] = useState(false)

  useEffect(() => {
    // Check if user has opted out of seeing this dialog
    const hideDialog = localStorage.getItem('hideCreatePostDialog')
    if (hideDialog === 'true' && open) {
      // If user opted out, immediately trigger the submit action
      onSubmit()
      onOpenChange(false)
    }
  }, [open])

  const handleSubmit = async () => {
    if (dontShowAgain) {
      localStorage.setItem('hideCreatePostDialog', 'true')
    }
    await onSubmit()
  }

  // Don't render the dialog if user has opted out
  const hideDialog = localStorage.getItem('hideCreatePostDialog')
  if (hideDialog === 'true') {
    return null
  }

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
        <AlertDialogFooter className="flex-col space-y-3 sm:space-y-0 sm:flex-row sm:justify-between">
          <div className="flex items-center space-x-2">
            <Switch
              id="dont-show-again"
              checked={dontShowAgain}
              onCheckedChange={setDontShowAgain}
            />
            <Label
              htmlFor="dont-show-again"
              className="text-sm text-muted-foreground cursor-pointer"
            >
              Don't remind me again
            </Label>
          </div>
          <div className="flex gap-2">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button loading={isLoading} onClick={handleSubmit} className="gap-2">
              <Sparkles className="size-4" />
              Start Generating
            </Button>
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
