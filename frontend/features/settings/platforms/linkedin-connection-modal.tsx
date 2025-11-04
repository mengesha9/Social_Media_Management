"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import { UserInfo } from "@/types/user"
import { ExternalLinkIcon, CheckCircleIcon } from "lucide-react"
import { useRouter } from "next/navigation"

interface LinkedInConnectionModalProps {
  user: UserInfo<{ withCredentials: true }>
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function LinkedInConnectionModal({
  user,
  open,
  onOpenChange,
}: LinkedInConnectionModalProps) {
  const router = useRouter()

  const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID!
  let redirectUrl = "http://localhost:3001"
  if (process.env.NEXT_PUBLIC_APP_URL) {
    redirectUrl = process.env.NEXT_PUBLIC_APP_URL
  }

  const redirectUri = `${redirectUrl}/api/linkedin/callback`
  const scope =
    "r_organization_social_feed r_organization_social r_organization_followers r_1st_connections_size r_basicprofile r_member_postAnalytics w_organization_social w_member_social_feed w_organization_social_feed w_member_social r_member_profileAnalytics"

  const createLinkedinAuthUrl = (action: "add" | "update", credentialId?: string) => {
    const state = JSON.stringify({ action, credentialId })
    return `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&state=${encodeURIComponent(state)}`
  }

  const hasLinkedInCredentials = user.credentials.some((cred) => cred.client === "linkedin")
  const linkedInCredential = user.credentials.find((cred) => cred.client === "linkedin")

  const isAddingNewAccount = open !== undefined && hasLinkedInCredentials

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="mx-auto max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LinkedInIcon className="h-5 w-5" />
            {isAddingNewAccount ? "Add Another LinkedIn Account" : "Connect Your LinkedIn Account"}
          </DialogTitle>
          <DialogDescription>
            {isAddingNewAccount
              ? "You already have a LinkedIn account connected. Follow these steps to add another one:"
              : "Follow these simple steps to connect your LinkedIn account to Squib:"}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {hasLinkedInCredentials && !isAddingNewAccount ? (
            // Show success message if user already has LinkedIn connected
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg bg-green-50 p-4 dark:bg-green-900/20">
                <CheckCircleIcon className="h-5 w-5 text-green-600 dark:text-green-400" />
                <div>
                  <p className="font-medium text-green-900 dark:text-green-100">
                    LinkedIn Connected Successfully!
                  </p>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    Your LinkedIn account is connected and ready to use with your AI agents.
                  </p>
                </div>
              </div>
              {linkedInCredential && (
                <div className="rounded-lg border p-4">
                  <p className="text-sm font-medium">Connected Account:</p>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {linkedInCredential.client === "linkedin" && 'email' in linkedInCredential.data 
                      ? linkedInCredential.data.email 
                      : 'LinkedIn Account Connected'}
                  </p>
                </div>
              )}
            </div>
          ) : (
            // Show connection steps
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="bg-primary/10 text-primary flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium">
                  1
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Go to LinkedIn and log out</p>
                  <p className="text-muted-foreground text-sm">
                    Visit linkedin.com and sign out of your current account
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 gap-2"
                    onClick={() => window.open("https://linkedin.com", "_blank")}
                  >
                    <ExternalLinkIcon className="h-3 w-3" />
                    Go to LinkedIn
                  </Button>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="bg-primary/10 text-primary flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium">
                  2
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Return to this page</p>
                  <p className="text-muted-foreground text-sm">
                    Come back to your credentials settings page
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="bg-primary/10 text-primary flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium">
                  3
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    Click the button below to connect your LinkedIn account
                  </p>
                  <p className="text-muted-foreground text-sm">
                    This will securely connect your LinkedIn account to Squib
                  </p>
                  <Button
                    className="mt-2 gap-2"
                    onClick={() => {
                      router.push(createLinkedinAuthUrl("add"))
                    }}
                  >
                    <LinkedInIcon className="h-4 w-4" />
                    Connect LinkedIn Account
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>
            Close
          </Button>
          {!hasLinkedInCredentials || isAddingNewAccount ? (
            <Button
              onClick={() => {
                onOpenChange?.(false)
              }}
              className="gap-2"
            >
              <CheckCircleIcon className="h-4 w-4" />
              Got it
            </Button>
          ) : (
            <Button
              onClick={() => {
                onOpenChange?.(false)
                router.push("/dashboard/settings/platforms")
              }}
              className="gap-2"
            >
              View Credentials
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
