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
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Clock, Sparkles } from "lucide-react"
import { useEffect, useState } from "react"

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
    const hideDialog = localStorage.getItem("hideCreatePostDialog")
    if (hideDialog === "true" && open) {
      // If user opted out, immediately trigger the submit action
      onSubmit()
      onOpenChange(false)
    }
  }, [open])

  const handleSubmit = async () => {
    if (dontShowAgain) {
      localStorage.setItem("hideCreatePostDialog", "true")
    }
    await onSubmit()
  }

  // Don't render the dialog if user has opted out
  const hideDialog = localStorage.getItem("hideCreatePostDialog")
  if (hideDialog === "true") {
    return null
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Sparkles className="text-primary size-5" />
            Generate AI-Powered Post
          </AlertDialogTitle>
          <AlertDialogDescription>
            Your AI persona will create a personalized post based on your instructions.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-start gap-3">
            <div className="bg-primary/10 rounded-full p-2">
              <Clock className="text-primary size-4" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">Generation Time</p>
              <p className="text-muted-foreground text-sm">
                Typically takes 2-3 minutes to craft the perfect post
              </p>
            </div>
          </div>
          <div className="bg-muted/30 rounded-lg border p-3">
            <p className="text-muted-foreground text-xs">
              <span className="font-medium">Pro tip:</span> Once ready, your post will appear in
              your feed automatically
            </p>
          </div>
        </div>
        <AlertDialogFooter className="flex-col space-y-3 sm:flex-row sm:justify-between sm:space-y-0">
          <div className="flex items-center space-x-2">
            <Switch
              id="dont-show-again"
              checked={dontShowAgain}
              onCheckedChange={setDontShowAgain}
            />
            <Label
              htmlFor="dont-show-again"
              className="text-muted-foreground cursor-pointer text-sm"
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
