import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { updateAgentCredentials } from "@/mutations/credentials/updateAgentCredentials"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { AtSignIcon, CheckCircle2Icon, Loader2Icon, MailIcon, PlusIcon } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"

export default function CredentialSelector() {
  const { agentData, user, setAgentData } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()
  const router = useRouter()
  const pathname = usePathname()
  const platformCredentials = user.credentials.filter(
    (credential) => credential.client === agentData.client,
  )
  const [isLoading, setIsLoading] = useState(false)
  const [selectedId, setSelectedId] = useState(agentData.credentialsId)
  const [isAddingAccount, setIsAddingAccount] = useState(false)

  const isAgentRunning =
    agentStatus?.find((status) => status.id === agentData.id)?.status === "running"

  const handleAddAccount = async () => {
    setIsAddingAccount(true)

    // Store current path as return URL
    const returnUrl = pathname

    try {
      if (agentData.client === "twitter") {
        // Call the OAuth initiation endpoint with returnUrl
        const response = await fetch("/api/auth/twitter/oauth", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ returnUrl }),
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
          }),
        })

        if (!response.ok) {
          throw new Error("Failed to initiate OAuth flow")
        }

        const { authUrl } = await response.json()
        window.location.href = authUrl
      } else if (agentData.client === "linkedin") {
        // For LinkedIn, navigate to the settings page
        // You can implement LinkedIn OAuth flow similarly if needed
        router.push("/dashboard/settings/platforms")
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

    setSelectedId(credentialId)
    setIsLoading(true)

    const { foundCredentials, error } = await updateAgentCredentials(agentData.id, credentialId)
    if (error || !foundCredentials) {
      setSelectedId(agentData.credentialsId)
      toast({
        title: "Error",
        description: "Failed to update agent credentials",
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
            </h3>
            <p className="text-muted-foreground mt-0.5 text-sm">
              Select which account this persona should use
            </p>
          </div>
          <div className="flex items-center gap-3">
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
              onClick={() => handleCredentialSelect(credential.id)}
              className={cn(
                "group relative flex cursor-pointer items-center gap-4 px-6 py-4 transition-all",
                "hover:bg-muted/50",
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
