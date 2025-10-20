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
import { ExternalLinkIcon, CheckCircleIcon } from "lucide-react"
import { useRouter } from "next/navigation"

interface LinkedInReauthenticationModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  credentialId: string
}

export function LinkedInReauthenticationModal({
  open,
  onOpenChange,
  credentialId,
}: LinkedInReauthenticationModalProps) {
  const router = useRouter()

  const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID!
  let redirectUrl = "http://localhost:3001"
  if (process.env.NEXT_PUBLIC_APP_URL) {
    redirectUrl = process.env.NEXT_PUBLIC_APP_URL
  }

  const redirectUri = `${redirectUrl}/api/linkedin/callback`
  const scope =
    "r_organization_social_feed r_organization_social r_organization_followers r_1st_connections_size r_member_postAnalytics w_organization_social r_basicprofile w_member_social_feed w_organization_social_feed w_member_social r_member_profileAnalytics"

  const createLinkedinAuthUrl = () => {
    const state = JSON.stringify({ action: "update", credentialId })
    return `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&state=${encodeURIComponent(state)}`
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="mx-auto max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LinkedInIcon className="h-5 w-5" />
            Reauthenticate LinkedIn Account
          </DialogTitle>
          <DialogDescription>
            LinkedIn requires reauthentication every 60 days. Follow these steps to maintain access
            to your account:
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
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
                  Come back to Squib after logging out of LinkedIn
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium">
                3
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Click the button below to reauthenticate</p>
                <p className="text-muted-foreground text-sm">
                  This will refresh your LinkedIn connection for another 60 days
                </p>
                <Button
                  className="mt-2 gap-2"
                  onClick={() => {
                    router.push(createLinkedinAuthUrl())
                  }}
                >
                  <LinkedInIcon className="h-4 w-4" />
                  Reauthenticate LinkedIn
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
