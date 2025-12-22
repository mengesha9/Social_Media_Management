"use client"

import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

interface InviteAcceptanceClientProps {
  invite: any
  user: any
  token: string
}

export default function InviteAcceptanceClient({
  invite,
  user: initialUser,
  token,
}: InviteAcceptanceClientProps) {
  const router = useRouter()
  const [user, setUser] = useState(initialUser)
  const [loading, setLoading] = useState(false)
  const [onboardingComplete, setOnboardingComplete] = useState(false)

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient()
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser()
      setUser(currentUser)

      // Check if onboarding is already complete for this agent
      if (currentUser && invite.agentId) {
        try {
          const response = await fetch(`/api/generation/status?agentId=${invite.agentId}`)
          if (response.ok) {
            const data = await response.json()
            // If generation is completed, onboarding is done
            if (data.status === "completed") {
              setOnboardingComplete(true)
            }
          }
        } catch (error) {
          console.error("Error checking onboarding status:", error)
        }
      }
    }
    checkAuth()
  }, [invite.agentId])

  const handleAcceptInvite = async () => {
    setLoading(true)
    try {
      const needsOnboarding = invite.inviteType.includes("onboarding") && !onboardingComplete
      const needsOAuth = invite.inviteType.includes("oauth")

      // If onboarding is complete but OAuth is still needed, go straight to OAuth
      if (onboardingComplete && needsOAuth) {
        const returnUrl = `/invite/${token}/oauth-complete`
        if (invite.platform === "twitter") {
          const response = await fetch("/api/auth/twitter/oauth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              returnUrl,
              context: "organization",
              inviteToken: token,
            }),
          })
          const { authUrl } = await response.json()
          window.location.href = authUrl
        } else if (invite.platform === "reddit") {
          const response = await fetch("/api/auth/reddit/oauth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              returnUrl,
              context: "organization",
              inviteToken: token,
            }),
          })
          const { authUrl } = await response.json()
          window.location.href = authUrl
        } else if (invite.platform === "linkedin") {
          const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID
          const appUrl = window.location.origin || "http://localhost:3001"
          const redirectUri = `${appUrl}/api/linkedin/callback`
          const scope = "r_basicprofile w_member_social"
          const state = JSON.stringify({
            action: "add",
            context: "organization",
            inviteToken: token,
            returnUrl,
          })
          const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&state=${encodeURIComponent(state)}`
          window.location.href = authUrl
        }
        return
      }

      if (needsOnboarding && !needsOAuth) {
        router.push(`/build-agent/${invite.agentId}/setup?invite=${token}`)
      } else if (needsOAuth && !needsOnboarding) {
        const returnUrl = `/invite/${token}/oauth-complete`
        if (invite.platform === "twitter") {
          const response = await fetch("/api/auth/twitter/oauth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              returnUrl,
              context: "organization",
              inviteToken: token,
            }),
          })
          const { authUrl } = await response.json()
          window.location.href = authUrl
        } else if (invite.platform === "reddit") {
          const response = await fetch("/api/auth/reddit/oauth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              returnUrl,
              context: "organization",
              inviteToken: token,
            }),
          })
          const { authUrl } = await response.json()
          window.location.href = authUrl
        } else if (invite.platform === "linkedin") {
          const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID
          const appUrl = window.location.origin || "http://localhost:3001"
          const redirectUri = `${appUrl}/api/linkedin/callback`
          const scope = "r_basicprofile w_member_social"
          const state = JSON.stringify({
            action: "add",
            context: "organization",
            inviteToken: token,
            returnUrl,
          })
          const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&state=${encodeURIComponent(state)}`
          window.location.href = authUrl
        }
      } else if (needsOnboarding && needsOAuth) {
        if (invite.agentId) {
          router.push(`/build-agent/${invite.agentId}/setup?invite=${token}`)
        } else {
          router.push(`/build-agent/setup?invite=${token}&platform=${invite.platform}`)
        }
      }
    } catch (error) {
      console.error("Error accepting invite:", error)
    } finally {
      setLoading(false)
    }
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="w-full max-w-md space-y-4 p-8">
          <h1 className="text-2xl font-bold">You've been invited</h1>
          <p className="text-muted-foreground">
            {invite.agency.name} has invited you to connect your {invite.platform} account.
          </p>
          <div className="space-y-2">
            <Button asChild className="w-full">
              <Link href={`/accounts/sign-in?redirect=/invite/${token}`}>Sign In</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href={`/accounts/sign-up?redirect=/invite/${token}`}>Sign Up</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const needsOAuth = invite.inviteType.includes("oauth")
  const buttonText =
    onboardingComplete && needsOAuth
      ? `Connect ${invite.platform.charAt(0).toUpperCase() + invite.platform.slice(1)} Account`
      : loading
        ? "Processing..."
        : "Accept Invite"

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="w-full max-w-md space-y-4 p-8">
        <h1 className="text-2xl font-bold">
          {onboardingComplete && needsOAuth ? "Complete Your Setup" : "You've been invited"}
        </h1>
        <p className="text-muted-foreground">
          {onboardingComplete && needsOAuth
            ? `You've completed the onboarding. Now connect your ${invite.platform} account to finish.`
            : `${invite.agency.name} has invited you to connect your ${invite.platform} account.`}
        </p>
        <Button onClick={handleAcceptInvite} disabled={loading} className="w-full">
          {buttonText}
        </Button>
      </div>
    </div>
  )
}
