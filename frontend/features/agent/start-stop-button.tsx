import { Button } from "@/components/ui/button"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { AgentInfo } from "@/types/agent"
import { StopIcon } from "@heroicons/react/24/outline"
import { PlayIcon } from "lucide-react"
import Link from "next/link"
import { checkAgentStartEligibility } from "@/mutations/agent/checkAgentStartEligibility"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"
import { trackAgentStarted, trackAgentStopped } from "@/lib/posthog-events"
import { trackTrialBehavior } from "@/lib/posthog-product-events"

export default function StartStopButton({
  agent,
  size = "default",
  className,
}: {
  agent: AgentInfo<{ withCredentials: true }>
  size?: "sm" | "default" | "lg"
  className?: string
}) {
  const { handleStartAgent, handleStopAgent, agentStatus } = useAgentStatus()
  const router = useRouter()

  const agentStatusData = agentStatus?.find((a) => a.id === agent.id)
  const status = agentStatusData?.status || "stopped"
  const statusReason = agentStatusData?.statusReason

  // Check if OAuth re-authentication is required
  const needsOAuthReauth = statusReason?.includes("OAuth re-authentication required")

  const handleOAuthReauth = async () => {
    try {
      const platform = agent.client || agent.credentials?.data?.client

      if (!platform) {
        throw new Error("Missing agent platform")
      }

      if (platform === "linkedin") {
        const credentialId = agent.credentials?.id
        const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID

        if (!credentialId) {
          throw new Error("Missing LinkedIn credential ID")
        }

        if (!clientId) {
          throw new Error("Missing LinkedIn client configuration")
        }

        const scope = "r_basicprofile w_member_social"
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin || "http://localhost:3001"
        const redirectUri = `${appUrl}/api/linkedin/callback`
        const state = JSON.stringify({ action: "update", credentialId })

        const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&state=${encodeURIComponent(state)}`

        window.location.href = authUrl
        return
      }

      if (platform === "twitter") {
        // Call the OAuth initiation endpoint with credentials ID and return URL
        const response = await fetch("/api/auth/twitter/oauth", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            credentialsId: agent.credentials?.id,
            returnUrl: window.location.pathname + window.location.search,
          }),
        })

        if (!response.ok) {
          throw new Error("Failed to initiate OAuth flow")
        }

        const { authUrl } = await response.json()

        window.location.href = authUrl
        return
      }

      if (platform === "reddit") {
        const response = await fetch("/api/auth/reddit/oauth", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            credentialsId: agent.credentials?.id,
            returnUrl: window.location.pathname + window.location.search,
          }),
        })

        if (!response.ok) {
          throw new Error("Failed to initiate Reddit OAuth flow")
        }

        const { authUrl } = await response.json()

        window.location.href = authUrl
        return
      }

      throw new Error("Unsupported platform for re-authentication")
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to start re-authentication. Please try again.",
        variant: "destructive",
      })
    }
  }

  // Check if credentials are missing or invalid
  const hasValidTwitterCredentials =
    agent.credentials?.data?.client === "twitter" &&
    ("oauthData" in agent.credentials.data || agent.credentials.data.username?.trim() !== "")

  const hasValidLinkedinCredentials =
    agent.credentials?.data?.client === "linkedin" &&
    new Date(agent.credentials.data.expiresAt) >= new Date()

  if (
    !agent.credentials ||
    (agent.client === "twitter" && !hasValidTwitterCredentials) ||
    (agent.client === "linkedin" && !hasValidLinkedinCredentials)
  ) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={className}>
            <Button className={`w-full ${size === "sm" ? "h-9" : ""}`} disabled size={size}>
              <PlayIcon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
              Start
            </Button>
          </div>
        </TooltipTrigger>
        <TooltipContent variant="outline" className="max-w-xs">
          <div className="space-y-1 text-center">
            {agent.isDraft ? (
              <p className="text-muted-foreground">
                Agent is in draft mode. Please complete onboarding to use this agent.
              </p>
            ) : agent.client === "twitter" ? (
              <>
                <p className="text-muted-foreground">
                  To start your agent, connect your X account.
                </p>
                <p className="text-muted-foreground">
                  <Link
                    href="/dashboard/settings/platforms"
                    className="hover:text-foreground underline"
                  >
                    Go to platform settings
                  </Link>
                </p>
              </>
            ) : agent.client === "linkedin" ? (
              <>
                <p className="text-muted-foreground">
                  To start your agent, connect your LinkedIn account.
                </p>
                <p className="text-muted-foreground">
                  <Link
                    href="/dashboard/settings/platforms"
                    className="hover:text-foreground underline"
                  >
                    Go to platform settings
                  </Link>
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">Your account has expired or is not connected.</p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    )
  }

  const handleStart = async () => {
    // Check if OAuth re-authentication is required
    if (needsOAuthReauth) {
      await handleOAuthReauth()
      return
    }

    const eligibility = await checkAgentStartEligibility(agent.id)

    if (!eligibility.eligible) {
      if (eligibility.needsUpgrade) {
        // Standard or trial user needs to upgrade to Pro
        toast({
          title: "Upgrade to Pro",
          description: "Upgrade to Pro to run multiple agents simultaneously",
        })
        router.push("/dashboard/settings/subscription")
        return
      } else if (eligibility.needsCheckout) {
        if (eligibility.checkoutType === "additional-agent") {
          // Pro user needs to buy additional agent slot - redirect directly to Stripe
          trackTrialBehavior("upgrade_prompt_shown", {
            agent_id: agent.id,
            agent_name: agent.name,
            checkout_type: "additional-agent",
            reason: "agent_limit",
          })
          
          // Show loading toast
          toast({
            title: "Redirecting to checkout...",
            description: "Taking you to purchase an additional agent slot",
          })

          try {
            // Call API to create checkout session
            const response = await fetch("/api/stripe/additional-agents-checkout", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                quantity: 1,
              }),
            })

            if (!response.ok) {
              const error = await response.json()
              throw new Error(error.error || "Failed to create checkout session")
            }

            const { checkoutUrl } = await response.json()

            // Redirect directly to Stripe checkout
            window.location.href = checkoutUrl
          } catch (error) {
            toast({
              title: "Failed to start checkout",
              description: error instanceof Error ? error.message : "Please try again later",
              variant: "destructive",
            })
            // Fallback to the checkout page if direct checkout fails
            router.push("/dashboard/agents/checkout/additional")
          }
        } else {
          // Free user or expired trial
          trackTrialBehavior("trial_limit_reached", {
            agent_id: agent.id,
            agent_name: agent.name,
            checkout_type: "trial",
          })
          router.push("/dashboard/agents/checkout")
        }
      } else {
        // Show generic error
        toast({
          title: "Cannot start agent",
          description: eligibility.error,
          variant: "destructive",
        })
      }
      return
    }

    trackAgentStarted(agent.id, agent.name)
    handleStartAgent(agent.id)
  }

  const handleStop = () => {
    trackAgentStopped(agent.id, agent.name, "user_stopped")
    handleStopAgent(agent.id)
  }

  const getButtonVariant = () => {
    if (status === "running") {
      return "destructive" // Always red when showing Stop button
    }
    if (needsOAuthReauth) {
      return "destructive" // Red for re-authentication
    }
    return "primary" // Purple for Start button
  }

  return (
    <Button
      onClick={() =>
        status === "starting" ? undefined : status === "running" ? handleStop() : handleStart()
      }
      className={`${size === "sm" ? "h-9 min-w-[80px]" : ""} ${className || ""}`}
      loading={status === "starting"}
      variant={getButtonVariant()}
      size={size}
    >
      {status === "running" ? (
        <>
          <StopIcon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
          Stop
        </>
      ) : needsOAuthReauth ? (
        <>
          <PlayIcon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
          Re-authenticate
        </>
      ) : (
        <>
          <PlayIcon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
          Start
        </>
      )}
    </Button>
  )
}