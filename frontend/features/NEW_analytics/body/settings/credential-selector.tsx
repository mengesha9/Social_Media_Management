import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import {
  AgentCredentialContext,
  getAgentCredentialContext,
} from "@/fetches/agent/getAgentCredentialContext"
import { updateAgentCredentials } from "@/mutations/credentials/updateAgentCredentials"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { credentialsTable, InferSelectModel } from "@squib/db"
import {
  AtSignIcon,
  CheckCircle2Icon,
  Loader2Icon,
  LockIcon,
  MailIcon,
  PlusIcon,
} from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"

export default function CredentialSelector() {
  const { agentData, user, setAgentData } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()
  const router = useRouter()
  const pathname = usePathname()

  // State for agency credential context
  const [credentialContext, setCredentialContext] = useState<AgentCredentialContext | null>(null)
  const [isLoadingContext, setIsLoadingContext] = useState(true)

  // Fetch credential context on mount
  useEffect(() => {
    const fetchContext = async () => {
      setIsLoadingContext(true)
      const { data, error } = await getAgentCredentialContext(agentData.id)
      if (data && !error) {
        setCredentialContext(data)
      }
      setIsLoadingContext(false)
    }
    fetchContext()
  }, [agentData.id])

  // Use agency credentials if agency agent, otherwise use user credentials
  const availableCredentials: InferSelectModel<typeof credentialsTable>[] = credentialContext
    ? credentialContext.credentials
    : user.credentials

  const platformCredentials = availableCredentials.filter(
    (credential) => credential.client === agentData.client,
  )

  // Determine if user can manage credentials
  const canManageCredentials = credentialContext?.canManageCredentials ?? true
  const isAgencyAgent = credentialContext?.isAgencyAgent ?? false

  const [isLoading, setIsLoading] = useState(false)
  const [selectedId, setSelectedId] = useState(agentData.credentialsId)
  const [isAddingAccount, setIsAddingAccount] = useState(false)

  const isAgentRunning =
    agentStatus?.find((status) => status.id === agentData.id)?.status === "running"

  const handleAddAccount = async () => {
    if (!canManageCredentials) {
      toast({
        title: "Permission denied",
        description: "Only organization owners and admins can add accounts",
        variant: "destructive",
      })
      return
    }

    setIsAddingAccount(true)

    // Store current path as return URL
    const returnUrl = pathname

    // Pass organization context if this is an agency agent
    const context = isAgencyAgent ? "organization" : undefined

    try {
      if (agentData.client === "twitter") {
        // Call the OAuth initiation endpoint with returnUrl
        const response = await fetch("/api/auth/twitter/oauth", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ returnUrl, context }),
        })

        if (!response.ok) {
          throw new Error("Failed to initiate OAuth flow")
        }

        const { authUrl } = await response.json()

        // Redirect to Twitter OAuth
        window.location.href = authUrl
      } else if (agentData.client === "reddit") {
        const response = await fetch("/api/auth/reddit/oauth", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            returnUrl,
            credentialsId: agentData.credentialsId || undefined,
            context,
          }),
        })

        if (!response.ok) {
          throw new Error("Failed to initiate OAuth flow")
        }

        const { authUrl } = await response.json()
        window.location.href = authUrl
      } else if (agentData.client === "linkedin") {
        // For LinkedIn, navigate to the appropriate settings page
        if (isAgencyAgent) {
          router.push("/dashboard/organization/platforms")
        } else {
          router.push("/dashboard/settings/platforms")
        }
      }
    } catch (err) {
      console.error("OAuth initiation error:", err)
      toast({
        title: "Error",
        description: "Failed to start authentication flow",
        variant: "destructive",
      })
      setIsAddingAccount(false)
    }
  }

  const handleCredentialSelect = async (credentialId: string) => {
    if (credentialId === agentData.credentialsId || isLoading) return

    if (!canManageCredentials) {
      toast({
        title: "Permission denied",
        description: "Only organization owners and admins can change credentials",
        variant: "destructive",
      })
      return
    }

    setSelectedId(credentialId)
    setIsLoading(true)

    const { foundCredentials, error } = await updateAgentCredentials(agentData.id, credentialId)
    if (error || !foundCredentials) {
      setSelectedId(agentData.credentialsId)
      toast({
        title: "Error",
        description: error || "Failed to update agent credentials",
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: isAgentRunning
          ? "Agent credentials updated. Please restart the agent for changes to take effect."
          : "Agent credentials updated",
        variant: isAgentRunning ? "default" : undefined,
      })

      setAgentData((prev) => ({
        ...prev,
        credentialsId: credentialId,
        credentials: foundCredentials,
      }))
    }
    setIsLoading(false)
  }

  // Show loading skeleton while fetching context
  if (isLoadingContext) {
    return (
      <div className="bg-card overflow-hidden rounded-xl border">
        <div className="bg-muted/30 border-b px-6 py-4">
          <div className="bg-muted h-6 w-32 animate-pulse rounded" />
          <div className="bg-muted mt-2 h-4 w-48 animate-pulse rounded" />
        </div>
        <div className="px-6 py-8">
          <div className="flex items-center gap-4">
            <div className="bg-muted h-5 w-5 animate-pulse rounded-full" />
            <div className="bg-muted h-4 w-40 animate-pulse rounded" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-card overflow-hidden rounded-xl border">
      <div className="bg-muted/30 border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              {agentData.client === "twitter"
                ? "X"
                : agentData.client === "linkedin"
                  ? "LinkedIn"
                  : "Reddit"}{" "}
              Account
              {platformCredentials.length > 0 && (
                <Badge variant="secondary" className="font-normal">
                  {platformCredentials.length}{" "}
                  {platformCredentials.length === 1 ? "account" : "accounts"}
                </Badge>
              )}
              {isAgencyAgent && (
                <Badge variant="outline" className="font-normal">
                  Organization
                </Badge>
              )}
            </h3>
            <p className="text-muted-foreground mt-0.5 text-sm">
              {isAgencyAgent && !canManageCredentials
                ? "Contact an admin to change credentials"
                : "Select which account this persona should use"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {canManageCredentials ? (
              <Button
                onClick={handleAddAccount}
                disabled={isAddingAccount}
                loading={isAddingAccount}
                size="sm"
                variant="outline"
                className="gap-2"
              >
                <PlusIcon className="h-4 w-4" />
                Add Account
              </Button>
            ) : (
              <div className="text-muted-foreground flex items-center gap-2 text-sm">
                <LockIcon className="h-4 w-4" />
                <span>View only</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="divide-y">
        {platformCredentials.map((credential) => {
          const isSelected = credential.id === selectedId
          const isCurrentlyActive = credential.id === agentData.credentialsId
          const dataClient = credential.data.client

          return (
            <div
              key={credential.id}
              onClick={() => canManageCredentials && handleCredentialSelect(credential.id)}
              className={cn(
                "group relative flex items-center gap-4 px-6 py-4 transition-all",
                canManageCredentials ? "hover:bg-muted/50 cursor-pointer" : "cursor-default",
                isSelected && "bg-primary/5 hover:bg-primary/10",
                isLoading && credential.id !== selectedId && "cursor-not-allowed opacity-50",
              )}
            >
              {/* Selection indicator */}
              <div className="flex-shrink-0">
                <div
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border-2 transition-all duration-200",
                    isSelected
                      ? "border-primary bg-primary"
                      : "border-muted-foreground/30 group-hover:border-muted-foreground/50",
                  )}
                >
                  {isSelected &&
                    (isLoading && credential.id === selectedId ? (
                      <Loader2Icon className="text-primary-foreground h-3 w-3 animate-spin" />
                    ) : (
                      <CheckCircle2Icon className="text-primary-foreground h-3 w-3" />
                    ))}
                </div>
              </div>

              {/* Account info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      "flex items-center gap-2 font-medium",
                      !isSelected && "text-foreground/90",
                    )}
                  >
                    <AtSignIcon className="text-muted-foreground h-4 w-4 flex-shrink-0" />
                    <span className="truncate">
                      {dataClient === "twitter"
                        ? credential.data.username
                        : dataClient === "reddit"
                          ? (credential.data as any).username
                          : (credential.data as any).name}
                    </span>
                  </div>
                  {isCurrentlyActive && (
                    <Badge variant="default" className="h-5 text-xs">
                      Active
                    </Badge>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <MailIcon className="text-muted-foreground/70 h-4 w-4 flex-shrink-0" />
                  <span className="text-muted-foreground truncate text-sm">
                    {(credential.data as any).email || "N/A"}
                  </span>
                </div>
              </div>

              {/* Additional info */}
              <div className="flex-shrink-0 text-right">
                {/* Followers count removed - not available in credential data */}
              </div>
            </div>
          )
        })}
      </div>

      {platformCredentials.length === 0 && (
        <div className="px-6 py-12 text-center">
          <p className="text-muted-foreground">No accounts found</p>
        </div>
      )}
    </div>
  )
}
