import { AgentStartOnboardingModal } from "@/components/agent/agent-start-onboarding-modal"
import { ProxyLocationModal } from "@/components/agent/proxy-location-modal"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { ProxyLocation } from "@/fetches/proxy/getProxyLocations"
import { Credential } from "@/fetches/user/getUserInfo"
import { trackAgentStarted, trackAgentStopped } from "@/lib/posthog-events"
import { updateAgentCredentials } from "@/mutations/credentials/updateAgentCredentials"
import { AgentInfo } from "@/types/agent"
import { toast } from "@/utils/toast"
import { useBilling } from "@flowglad/react"
import { StopIcon } from "@heroicons/react/24/outline"
import { ChevronDownIcon, Loader2, PlayIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

type AgentWithOptionalBucket = AgentInfo<{ withCredentials: true }> & {
  agencyBucket?: AgentInfo<{ withBucket: true }>["agencyBucket"]
  isClientAccess?: boolean
  accessType?: string
}

export default function StartStopButton({
  agent,
  size = "default",
  className,
  dropdownButtons = false,
  availableCredentials,
}: {
  agent: AgentWithOptionalBucket
  size?: "sm" | "default" | "lg"
  className?: string
  dropdownButtons?: boolean
  availableCredentials?: Credential[]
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
  const [isPending, startTransition] = useTransition()
  const [isLinking, setIsLinking] = useState(false)

  const [proxyModalOpen, setProxyModalOpen] = useState(false)
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false)

  const agentStatusData = agentStatus?.find((a) => a.id === agent.id)
  const status = agentStatusData?.status || "stopped"
  const statusReason = agentStatusData?.statusReason

  const needsOAuthReauth = statusReason?.includes("OAuth re-authentication required")

  const firstStartOnboardingCompleted = (agent as any).firstStartOnboardingCompleted ?? false

  // Check agency permissions for agency bucket agents
  const userRole = user.agencyRole?.role
  const isAgencyAgent = !!agent.agencyBucketId
  const hasBucketUsersData = !!agent.agencyBucket?.users
  const isUserInBucket = hasBucketUsersData
    ? (agent.agencyBucket?.users?.some((u) => u.userId === user.id) ?? false)
    : undefined

  // Determine if user has permission to control this agent
  let hasAgencyPermission = true
  let agencyPermissionReason = ""

  // Check if user has read-only access via client access (invite)
  if ("isClientAccess" in agent && agent.isClientAccess) {
    hasAgencyPermission = false
    agencyPermissionReason = "You have read-only access to this agent"
  } else if (isAgencyAgent) {
    if (!userRole) {
      // User has no role in this agency
      hasAgencyPermission = false
      agencyPermissionReason = "You do not have permission to access this agent"
    } else if (userRole === "viewer") {
      // Viewers cannot start/stop agents
      hasAgencyPermission = false
      agencyPermissionReason = "Viewers do not have permission to control agents"
    } else if (
      userRole !== "owner" &&
      userRole !== "admin" &&
      hasBucketUsersData &&
      isUserInBucket === false
    ) {
      hasAgencyPermission = false
      agencyPermissionReason = "You must be a member of this bucket to control this agent"
    }
  }

  const SHOW_PROXY_MODAL_ON_EVERY_START = true

  const proxyLocationSelected = (agent as any).proxyLocationSelected ?? false
  const needsProxySelection =
    status === "stopped" && (SHOW_PROXY_MODAL_ON_EVERY_START || !proxyLocationSelected)

  const needsOnboarding = status === "stopped" && !firstStartOnboardingCompleted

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

  const needsCredentials =
    !agent.credentials ||
    (agent.client === "twitter" && !hasValidTwitterCredentials) ||
    (agent.client === "linkedin" && !hasValidLinkedinCredentials)

  // Filter available credentials matching the agent's platform
  const matchingCredentials =
    availableCredentials?.filter((cred) => {
      if (cred.client !== agent.client) return false
      // Validate the credential is usable
      if (cred.data.client === "twitter") {
        return "oauthData" in cred.data || cred.data.username?.trim() !== ""
      }
      if (cred.data.client === "linkedin") {
        return new Date(cred.data.expiresAt) >= new Date()
      }
      return true
    }) ?? []

  // Get display name for a credential
  const getCredentialDisplayName = (cred: Credential) => {
    if (cred.data.client === "twitter") return `@${cred.data.username}`
    if (cred.data.client === "linkedin") return cred.data.name
    if (cred.data.client === "reddit") return `u/${cred.data.username}`
    return "Account"
  }

  // Handle selecting a credential and starting the agent
  const handleSelectCredentialAndStart = async (credentialId: string) => {
    setIsLinking(true)
    try {
      const result = await updateAgentCredentials(agent.id, credentialId)
      if (result.error) {
        toast({ title: "Error", description: result.error, variant: "destructive" })
        return
      }
      // Credential linked successfully, now start the agent
      trackAgentStarted(agent.id, agent.name)
      handleStartAgent(agent.id)
      router.refresh()
    } catch {
      toast({ title: "Error", description: "Failed to link credentials", variant: "destructive" })
    } finally {
      setIsLinking(false)
    }
  }

  if (needsCredentials) {
    // If matching credentials exist, show dropdown to select and start
    if (matchingCredentials.length > 0 && !dropdownButtons) {
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <div className={className}>
              <Button
                className={`w-full ${size === "sm" ? "h-9" : ""}`}
                size={size}
                variant="primary"
                loading={isLinking}
              >
                <PlayIcon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
                Start
                <ChevronDownIcon className={size === "sm" ? "ml-1 h-3 w-3" : "ml-1 h-4 w-4"} />
              </Button>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <div className="text-muted-foreground px-2 py-1.5 text-xs font-medium">
              Select account to link
            </div>
            {matchingCredentials.map((cred) => (
              <DropdownMenuItem
                key={cred.id}
                onClick={() => handleSelectCredentialAndStart(cred.id)}
                className="cursor-pointer"
              >
                {getCredentialDisplayName(cred)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )
    }

    // No matching credentials - show tooltip with link to settings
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

    if (needsOnboarding) {
      setOnboardingModalOpen(true)
      return
    }

    if (needsProxySelection) {
      setProxyModalOpen(true)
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

  const checkConcurrencyLimits = () => {
    if (agent.type === "engagement_only") {
      const currentRunningOfType =
        agentStatus?.filter((a) => a.type === "engagement_only" && status !== "stopped").length ?? 0
      const limit =
        currentSubscriptions?.filter((s) =>
          s.subscriptionItems.some((i) => i.price?.slug?.includes("engagement_only")),
        ).length ?? 0
      if (currentRunningOfType >= limit) {
        setConcurrencyLimitDialogOpen(true)
        return true
      }
    }
    if (agent.type === "full_access") {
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
        return true
      }
    }
    return false
  }

  const handleOnboardingComplete = async (location: ProxyLocation | null) => {
    if (!location) {
      toast({
        title: "Error",
        description: "Please select a proxy location",
        variant: "destructive",
      })
      return
    }

    if (checkConcurrencyLimits()) {
      return
    }

    trackAgentStarted(agent.id, agent.name)
    handleStartAgent(agent.id, {
      country: location.country,
      state: location.state,
      city: location.city,
      zip: location.zip,
    })
    setOnboardingModalOpen(false)
  }

  const handleProxyLocationConfirm = async (location: ProxyLocation | null) => {
    if (!location) {
      toast({
        title: "Error",
        description: "Please select a proxy location",
        variant: "destructive",
      })
      return
    }

    if (checkConcurrencyLimits()) {
      return
    }

    trackAgentStarted(agent.id, agent.name)
    handleStartAgent(agent.id, {
      country: location.country,
      state: location.state,
      city: location.city,
      zip: location.zip,
    })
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
    <>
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

      <AgentStartOnboardingModal
        open={onboardingModalOpen}
        onOpenChange={setOnboardingModalOpen}
        onComplete={handleOnboardingComplete}
        agentId={agent.id}
        agentName={agent.name}
        agentClient={agent.client}
      />
      <ProxyLocationModal
        open={proxyModalOpen}
        onOpenChange={setProxyModalOpen}
        onConfirm={handleProxyLocationConfirm}
        agentName={agent.name}
        defaultLocation={
          (agent as any).proxyCountry
            ? {
                country: (agent as any).proxyCountry || "",
                state: (agent as any).proxyState || undefined,
                city: (agent as any).proxyCity || undefined,
                zip: (agent as any).proxyZip || undefined,
                label: "",
              }
            : null
        }
      />
    </>
  )
}
