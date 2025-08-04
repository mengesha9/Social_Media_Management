"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { ExternalLinkIcon, CheckCircleIcon } from "lucide-react"

interface TwitterAccountSwitchModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onProceedWithOAuth: () => void
}

export function TwitterAccountSwitchModal({
  open,
  onOpenChange,
  onProceedWithOAuth,
}: TwitterAccountSwitchModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="mx-auto max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TwitterIcon className="h-5 w-5" />
            Connect Different Twitter/X Account
          </DialogTitle>
          <DialogDescription>
            To connect a different Twitter/X account, please follow these steps to ensure proper account selection:
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium">
                1
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Log out of Twitter/X</p>
                <p className="text-muted-foreground text-sm">
                  Visit twitter.com or x.com and sign out of your current account
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 gap-2"
                  onClick={() => window.open("https://twitter.com/logout", "_blank")}
                >
                  <ExternalLinkIcon className="h-3 w-3" />
                  Go to Twitter Logout
                </Button>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium">
                2
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Return to Squib</p>
                <p className="text-muted-foreground text-sm">
                  Come back to this page after logging out of Twitter/X
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium">
                3
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">
                  Click the button below to connect new account
                </p>
                <p className="text-muted-foreground text-sm">
                  This will allow you to connect a different Twitter/X account
                </p>
                <Button
                  className="mt-2 gap-2"
                  onClick={() => {
                    onOpenChange(false)
                    onProceedWithOAuth()
                  }}
                >
                  <TwitterIcon className="h-4 w-4" />
                  Connect Twitter Account
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onOpenChange(false)
            }}
            className="gap-2"
          >
            <CheckCircleIcon className="h-4 w-4" />
            Got it
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}