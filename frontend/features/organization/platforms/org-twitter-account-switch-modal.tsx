"use client"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CheckCircleIcon, ExternalLinkIcon } from "lucide-react"

interface OrgTwitterAccountSwitchModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onProceedWithOAuth: (forceNewAccount?: boolean) => void
}

export function OrgTwitterAccountSwitchModal({
  open,
  onOpenChange,
  onProceedWithOAuth,
}: OrgTwitterAccountSwitchModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="mx-auto max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TwitterIcon className="h-5 w-5" />
            Connect Twitter Account for Organization
          </DialogTitle>
          <DialogDescription>
            To connect a Twitter account to your organization, follow the steps below. If you want
            to connect a different account than the one currently logged in, you'll need to log out
            first.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          <div className="bg-muted/50 border-border rounded-lg border p-4">
            <p className="mb-2 text-sm font-medium">Important: To add a different X account</p>
            <p className="text-muted-foreground text-sm">
              You must log out of your current X account first. Otherwise, Twitter will
              automatically use your currently logged-in account.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium">
                <CheckCircleIcon className="h-3 w-3" />
              </div>
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium">Step 1: Log Out of X (Required)</p>
                <p className="text-muted-foreground text-sm">
                  Log out of your current X account to allow connecting a different account. This
                  opens in a new tab.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 gap-2"
                  onClick={() => window.open("https://twitter.com/logout", "_blank")}
                >
                  <ExternalLinkIcon className="h-3 w-3" />
                  Open Twitter Logout Page
                </Button>
              </div>
            </div>

            <div className="border-t pt-3">
              <div className="flex items-start gap-3">
                <div className="bg-muted text-muted-foreground flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm">
                  <ExternalLinkIcon className="h-3 w-3" />
                </div>
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-medium">Step 2: Connect New Account</p>
                  <p className="text-muted-foreground text-sm">
                    After logging out, click below to start the OAuth flow. You'll be able to sign
                    in with a different X account for your organization.
                  </p>
                  <Button
                    className="mt-2 gap-2"
                    onClick={() => {
                      onOpenChange(false)
                      onProceedWithOAuth(true)
                    }}
                  >
                    <TwitterIcon className="h-4 w-4" />
                    Connect to X Account
                  </Button>
                </div>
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
