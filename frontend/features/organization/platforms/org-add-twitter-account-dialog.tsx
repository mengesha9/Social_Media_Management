"use client"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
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
import { OrganizationCredential } from "@/fetches/organization/getOrganizationCredentials"
import { ShieldCheckIcon } from "lucide-react"
import React, { useState } from "react"
import { OrgTwitterAccountSwitchModal } from "./org-twitter-account-switch-modal"

interface OrgTwitterAccountDialogProps {
  updateCredentials: React.Dispatch<React.SetStateAction<OrganizationCredential[]>>
  isOpen: boolean
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>
  existingCredentials: OrganizationCredential[]
}

export default function OrgAddTwitterAccountDialog({
  existingCredentials,
  isOpen,
  setIsOpen,
}: OrgTwitterAccountDialogProps) {
  const [error, setError] = useState<string | null>(null)
  const [isConnectingOAuth, setIsConnectingOAuth] = useState(false)
  const [showAccountSwitchModal, setShowAccountSwitchModal] = useState(false)

  const handleConnectOAuth = async () => {
    const hasExistingTwitterCredentials = existingCredentials.some((cred) => {
      return cred.data.client === "twitter"
    })

    if (hasExistingTwitterCredentials) {
      setShowAccountSwitchModal(true)
      return
    }

    setIsOpen(false)
    await proceedWithOAuth()
  }

  const proceedWithOAuth = async () => {
    setIsConnectingOAuth(true)
    setError(null)

    try {
      const response = await fetch("/api/auth/twitter/oauth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          forceLogin: true,
          context: "organization",
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to initiate OAuth flow")
      }

      const { authUrl } = await response.json()
      window.location.href = authUrl
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start OAuth flow")
      setIsConnectingOAuth(false)
    }
  }

  const hasExistingTwitterCredentials = existingCredentials.some((cred) => {
    return cred.data.client === "twitter"
  })

  return (
    <>
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Add Twitter account for Organization</AlertDialogTitle>
            <AlertDialogDescription>
              Connect a Twitter account to your organization using OAuth.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* OAuth 2.0 Section */}
          <div className="bg-card border-border space-y-3 rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <div className="bg-muted text-muted-foreground rounded-md p-2">
                <ShieldCheckIcon className="size-5" />
              </div>
              <div>
                <h4 className="text-foreground font-medium">Official Twitter API (Recommended)</h4>
                <p className="text-foreground-secondary text-sm">
                  Connect using Twitter's official OAuth 2.0 API for improved reliability and
                  security.
                </p>
              </div>
            </div>
            <Button
              onClick={handleConnectOAuth}
              disabled={isConnectingOAuth}
              loading={isConnectingOAuth}
              variant="primary"
              className="w-full"
            >
              <TwitterIcon className="mr-2 size-4" />
              Connect with Twitter OAuth
            </Button>
            {hasExistingTwitterCredentials && (
              <p className="text-muted-foreground text-center text-xs">
                Tip: If you see the wrong account, you'll be prompted to sign out first
              </p>
            )}
          </div>

          {error && (
            <div className="bg-destructive-background text-destructive-foreground border-destructive-border flex items-center gap-2 rounded-lg border p-3 text-sm">
              <span>{error}</span>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button disabled={isConnectingOAuth} variant="ghost">
                Cancel
              </Button>
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <OrgTwitterAccountSwitchModal
        open={showAccountSwitchModal}
        onOpenChange={setShowAccountSwitchModal}
        onProceedWithOAuth={proceedWithOAuth}
      />
    </>
  )
}
