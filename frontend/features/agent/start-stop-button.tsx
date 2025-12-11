import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { trackAgentStarted, trackAgentStopped } from "@/lib/posthog-events"
import { AgentInfo } from "@/types/agent"
import { toast } from "@/utils/toast"
import { useBilling } from "@flowglad/react"
import { StopIcon } from "@heroicons/react/24/outline"
import { Loader2, PlayIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

type AgentWithOptionalBucket = AgentInfo<{ withCredentials: true }> & {
  agencyBucket?: AgentInfo<{ withBucket: true }>["agencyBucket"]
}

export default function StartStopButton({
  agent,
  size = "default",
  className,
  dropdownButtons = false,
}: {
  agent: AgentWithOptionalBucket
  size?: "sm" | "default" | "lg"
  className?: string
  dropdownButtons?: boolean
}) {
  const {
    handleStartAgent,
    handleStopAgent,
    agentStatus,
    concurrencyLimitDialogOpen,
    setConcurrencyLimitDialogOpen,
    user,
  } = useAgentStatus()
  const { currentSubscriptions } = useBilling()
  const router = useRouter()

  const agentStatusData = agentStatus?.find((a) => a.id === agent.id)
  const status = agentStatusData?.status || "stopped"
  const statusReason = agentStatusData?.statusReason

  // Check if OAuth re-authentication is required
  const needsOAuthReauth = statusReason?.includes("OAuth re-authentication required")

  // Check agency permissions for agency bucket agents
  const userRole = user.agencyRole?.role
  const isAgencyAgent = !!agent.agencyBucketId
  const isUserInBucket = agent.agencyBucket?.users?.some((u) => u.userId === user.id) ?? false

  // Determine if user has permission to control this agent
  let hasAgencyPermission = true
  let agencyPermissionReason = ""

  if (isAgencyAgent) {
    if (!userRole) {
      // User has no role in this agency
      hasAgencyPermission = false
      agencyPermissionReason = "You do not have permission to access this agent"
    } else if (userRole === "viewer") {
      // Viewers cannot start/stop agents
      hasAgencyPermission = false
      agencyPermissionReason = "Viewers do not have permission to control agents"
    } else if (userRole !== "owner" && !isUserInBucket) {
      // Non-owners must be members of the bucket
      hasAgencyPermission = false
      agencyPermissionReason = "You must be a member of this bucket to control this agent"
    }
  }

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
        const appUrl =
          process.env.NEXT_PUBLIC_APP_URL || window.location.origin || "http://localhost:3001"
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
          error instanceof Error
            ? error.message
            : "Failed to start re-authentication. Please try again.",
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
          {dropdownButtons ? (
            <div>
              <DropdownMenuItem disabled asChild>
                <span className="text-success! flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75">
                  Start agent
                </span>
              </DropdownMenuItem>
            </div>
          ) : (
            <div className={className}>
              <Button className={`w-full ${size === "sm" ? "h-9" : ""}`} disabled size={size}>
                <PlayIcon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
                Start
              </Button>
            </div>
          )}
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

  // Check if user lacks agency permission
  if (!hasAgencyPermission) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {dropdownButtons ? (
            <div>
              <DropdownMenuItem disabled asChild>
                <span className="text-success! flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75">
                  Start agent
                </span>
              </DropdownMenuItem>
            </div>
          ) : (
            <div className={className}>
              <Button className={`w-full ${size === "sm" ? "h-9" : ""}`} disabled size={size}>
                <PlayIcon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
                Start
              </Button>
            </div>
          )}
        </TooltipTrigger>
        <TooltipContent variant="outline" className="max-w-xs">
          <div className="space-y-1 text-center">
            <p className="text-muted-foreground">{agencyPermissionReason}</p>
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

    if (agent.type === "engagement_only") {
      const currentRunningOfType =
        agentStatus?.filter((a) => a.type === "engagement_only" && status !== "stopped").length ?? 0
      const limit =
        currentSubscriptions?.filter((s) =>
          s.subscriptionItems.some((i) => i.price?.slug?.includes("engagement_only")),
        ).length ?? 0
      if (currentRunningOfType >= limit) {
        setConcurrencyLimitDialogOpen(true)
        return
      }
    }
    if (agent.type === "full_access") {
      // here we also check the client
      const currentRunningOfType =
        agentStatus?.filter(
          (a) => a.client === agent.client && a.type === "full_access" && status !== "stopped",
        ).length ?? 0
      const limit =
        currentSubscriptions?.filter((s) =>
          s.subscriptionItems.some(
            (i) => i.price?.slug?.includes("full_access") || i.price?.slug?.includes("agency"),
          ),
        ).length ?? 0
      if (currentRunningOfType >= limit) {
        setConcurrencyLimitDialogOpen(true)
        return
      }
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

  if (dropdownButtons) {
    if (agent.isDraft) {
      return (
        <DropdownMenuItem asChild>
          <span className="!text-muted-foreground pointer-events-none flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm opacity-50 transition-colors duration-75">
            Draft agent
          </span>
        </DropdownMenuItem>
      )
    } else {
      if (status === "starting") {
        return (
          <DropdownMenuItem asChild>
            <span className="!text-muted-foreground pointer-events-none flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm opacity-50 transition-colors duration-75">
              Agent loading
              <Loader2 className="h-4 w-4 animate-spin" />
            </span>
          </DropdownMenuItem>
        )
      }
      if (status === "running") {
        return (
          <DropdownMenuItem asChild>
            <span
              onClick={handleStop}
              className="!text-destructive flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75"
            >
              Stop agent
            </span>
          </DropdownMenuItem>
        )
      }
      if (status === "stopped") {
        return (
          <DropdownMenuItem asChild>
            <span
              onClick={handleStart}
              className="!text-success flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75"
            >
              Start agent
            </span>
          </DropdownMenuItem>
        )
      } else return <></>
    }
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
