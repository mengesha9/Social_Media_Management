"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import { Button } from "@/components/ui/button"
import { UserInfo } from "@/types/user"
import { format } from "date-fns"
import { InfoIcon, PlusIcon, SearchIcon, ExternalLinkIcon, Eye } from "lucide-react"
import React, { useState, useMemo, useEffect } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { credentialsTable, InferSelectModel, agentsTable } from "@squib/db"
import DeleteCredentialDialog from "./delete-credential-dialog"
import { useRouter } from "next/navigation"
import { Alert, AlertDescription } from "@/components/ui/alert"
import AgentCredentialSelector from "./agent-credential-selector"
import StartStopButton from "@/features/agent/start-stop-button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { LinkedInConnectionModal } from "./linkedin-connection-modal"
import { LinkedInReauthenticationModal } from "./linkedin-reauthentication-modal"
import { LinkedInCountdown } from "./linkedin-countdown"
import { differenceInDays } from "date-fns"
import AddTwitterAccountDialog from "./add-twitter-account-dialog"
import { TwitterAccountSwitchModal } from "./twitter-account-switch-modal"

export default function CredentialsSettings({
  user: initialUser,
}: {
  user: UserInfo<{ withCredentials: true; withAgents: true }>
}) {
  const [user] = useState(initialUser)
  const [credentials, setCredentials] = useState(user.credentials)

  // Update credentials when initialUser changes
  useEffect(() => {
    setCredentials(initialUser.credentials)
  }, [initialUser.credentials])
  const [searchQuery, setSearchQuery] = useState("")
  const router = useRouter()
  const { agentStatus } = useAgentStatus()
  const searchParams = useSearchParams()
  const [isAddLinkedinAccountDialogOpen, setIsAddLinkedinAccountDialogOpen] = useState(false)
  const [reauthModalState, setReauthModalState] = useState<{
    open: boolean
    credentialId: string | null
  }>({
    open: false,
    credentialId: null,
  })
  const [isAddTwitterAccountDialogOpen, setIsAddTwitterAccountDialogOpen] = useState(false)
  const [showTwitterAccountSwitchModal, setShowTwitterAccountSwitchModal] = useState(false)

  // Check if user has LinkedIn credentials
  const hasLinkedInCredentials = credentials.some((cred) => cred.client === "linkedin")
  // Check if user has Reddit credentials
  const hasRedditCredentials = credentials.some((cred) => cred.client === "reddit")

  useEffect(() => {
    const error = searchParams?.get("error")
    const autoMapped = searchParams?.get("autoMapped")
    const agentName = searchParams?.get("agent")

    if (error === "duplicate_account") {
      toast.error("This LinkedIn account is already connected to your profile")
      // Remove error from URL
      const newUrl = new URL(window.location.href)
      newUrl.searchParams.delete("error")
      router.replace(newUrl.pathname + newUrl.search)
    }

    // Show success notification for auto-mapped credentials
    if (autoMapped === "true" && agentName) {
      toast.success(`Credentials automatically linked to ${agentName}`)
      // Remove auto-mapping params from URL
      const newUrl = new URL(window.location.href)
      newUrl.searchParams.delete("autoMapped")
      newUrl.searchParams.delete("agent")
      router.replace(newUrl.pathname + newUrl.search)
    }
  }, [searchParams, router])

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

  const proceedWithTwitterOAuth = async () => {
    try {
      // Call the OAuth initiation endpoint
      const response = await fetch("/api/auth/twitter/oauth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        throw new Error("Failed to initiate OAuth flow")
      }

      const { authUrl } = await response.json()

      // Redirect to Twitter OAuth
      window.location.href = authUrl
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start OAuth flow")
    }
  }

  const handleTwitterOAuth = () => {
    // Check if user already has ANY Twitter credentials (OAuth or regular)
    const hasExistingTwitterCredentials = credentials.some((cred) => {
      return cred.data.client === "twitter"
    })

    // If they have existing Twitter credentials, show the account switch modal
    if (hasExistingTwitterCredentials) {
      setShowTwitterAccountSwitchModal(true)
      return
    }

    // Otherwise open the regular add dialog
    setIsAddTwitterAccountDialogOpen(true)
  }

  const handleRedditOAuth = async () => {
    try {
      // Check if user already has Reddit credentials
      if (hasRedditCredentials) {
        toast.error("You already have a Reddit account connected. Reddit only allows one account per user.")
        return
      }

      // Call the OAuth initiation endpoint with POST
      const response = await fetch("/api/auth/reddit/oauth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          returnUrl: "/dashboard/settings/platforms",
          credentialsId: undefined
        })
      })
      
      if (!response.ok) {
        throw new Error("Failed to initiate Reddit OAuth flow")
      }

      const { authUrl } = await response.json()
      
      // Redirect to Reddit OAuth
      window.location.href = authUrl
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start Reddit OAuth flow")
    }
  }

  const hasAgents = user.agents && user.agents.length > 0

  // Filter credentials based on search query
  const filteredCredentials = useMemo(() => {
    if (!searchQuery) return credentials

    const query = searchQuery.toLowerCase()
    return credentials.filter((credential) => {
      const platformName = credential.client === "twitter" ? "x" : credential.client === "linkedin" ? "linkedin" : "reddit"
      const accountName =
        credential.data.client === "twitter" ? credential.data.username : 
        credential.data.client === "linkedin" ? credential.data.name :
        credential.data.client === "reddit" ? credential.data.username : ""
      const email = credential.data.client === "reddit" ? "" : (credential.data.email || "")

      return (
        platformName.includes(query) ||
        accountName?.toLowerCase().includes(query) ||
        email.toLowerCase().includes(query)
      )
    })
  }, [credentials, searchQuery])

  return (
    <div className="space-y-6">
      <LinkedInConnectionModal
        user={user}
        open={isAddLinkedinAccountDialogOpen}
        onOpenChange={setIsAddLinkedinAccountDialogOpen}
      />

      <AddTwitterAccountDialog
        updateCredentials={setCredentials}
        existingCredentials={credentials}
        isOpen={isAddTwitterAccountDialogOpen}
        setIsOpen={setIsAddTwitterAccountDialogOpen}
      />

      <TwitterAccountSwitchModal
        open={showTwitterAccountSwitchModal}
        onOpenChange={setShowTwitterAccountSwitchModal}
        onProceedWithOAuth={proceedWithTwitterOAuth}
      />

      {reauthModalState.credentialId && (
        <LinkedInReauthenticationModal
          open={reauthModalState.open}
          onOpenChange={(open) => setReauthModalState({ ...reauthModalState, open })}
          credentialId={reauthModalState.credentialId}
        />
      )}

      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
          <Input
            placeholder="Search platforms..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="gap-2">
              <PlusIcon className="h-4 w-4" />
              Add account
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={handleTwitterOAuth}>
              <TwitterIcon className="h-4 w-4" />
              Twitter / X
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                if (hasLinkedInCredentials) {
                  // If user already has LinkedIn connected, show the modal
                  setIsAddLinkedinAccountDialogOpen(true)
                } else {
                  // If user doesn't have LinkedIn connected, go directly to OAuth
                  router.push(createLinkedinAuthUrl("add"))
                }
              }}
            >
              <LinkedinIcon className="h-4 w-4" />
              LinkedIn
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={handleRedditOAuth}
              disabled={hasRedditCredentials}
            >
              <RedditIcon className="h-4 w-4" />
              Reddit {hasRedditCredentials && "(1 account limit)"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Alert for no agents */}
      {!hasAgents && (
        <Alert className="border-muted-foreground/20">
          <div className="flex items-center justify-center gap-3">
            <InfoIcon className="h-4 w-4 flex-shrink-0" />
            <AlertDescription className="text-center">
              You don't have any AI agents yet. Create an agent first to assign platform accounts to
              it.
            </AlertDescription>
          </div>
        </Alert>
      )}

      {/* Platforms Grid/List */}
      {filteredCredentials.length === 0 ? (
        <div className="bg-muted/20 rounded-lg border border-dashed p-12 text-center">
          <div className="bg-muted mx-auto flex h-16 w-16 items-center justify-center rounded-full">
            <SearchIcon className="text-muted-foreground h-8 w-8" />
          </div>
          <div className="mt-4 space-y-2">
            <h3 className="text-lg font-medium">
              {credentials.length === 0 ? "No platform accounts connected" : "No platforms found"}
            </h3>
            <p className="text-muted-foreground text-sm">
              {credentials.length === 0
                ? "Connect your Twitter, LinkedIn, or Reddit account to get started with AI agents"
                : "Try adjusting your search terms or add a new account"}
            </p>
          </div>
          {credentials.length === 0 && (
            <div className="mt-6 flex justify-center gap-2">
              <Button variant="outline" size="sm" onClick={handleTwitterOAuth} className="gap-2">
                <TwitterIcon className="h-4 w-4" />
                Add Twitter
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push(createLinkedinAuthUrl("add"))}
                className="gap-2"
              >
                <LinkedinIcon className="h-4 w-4" />
                Add LinkedIn
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRedditOAuth}
                className="gap-2"
              >
                <RedditIcon className="h-4 w-4" />
                Add Reddit
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCredentials.map((credential) => {
            const connectedAgents = hasAgents
              ? user.agents.filter(
                  (agent: InferSelectModel<typeof agentsTable>) =>
                    agent.credentialsId === credential.id,
                )
              : []
            const activeAgent = connectedAgents.find(
              (agent) => agentStatus?.find((s) => s.id === agent.id)?.status === "running",
            )
            const agentForButton = activeAgent || connectedAgents[0]

            return (
              <div
                key={credential.id}
                className="bg-card hover:bg-muted/20 rounded-lg border p-4 transition-colors sm:p-6"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Platform Info */}
                  <div className="flex items-start gap-3 sm:items-center sm:gap-4">
                    <div className="bg-muted flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border sm:h-12 sm:w-12">
                      {credential.client === "twitter" ? (
                        <TwitterIcon className="h-5 w-5 sm:h-6 sm:w-6" />
                      ) : credential.client === "linkedin" ? (
                        <LinkedinIcon className="h-5 w-5 sm:h-6 sm:w-6" />
                      ) : (
                        <RedditIcon className="h-5 w-5 sm:h-6 sm:w-6" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
                        <h3 className="text-base font-semibold sm:text-base">
                          {credential.client === "twitter" ? "X (Twitter)" : 
                           credential.client === "linkedin" ? "LinkedIn" : "Reddit"}
                        </h3>
                        {activeAgent && (
                          <Badge
                            variant="default"
                            className="h-5 w-fit bg-green-600 text-xs hover:bg-green-700"
                          >
                            Active
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1 space-y-1 sm:space-y-0">
                        {/* Username/Name - Always on its own line on mobile */}
                        <div className="flex items-center">
                          {credential.data.client === "twitter" ? (
                            <a
                              href={`https://x.com/${credential.data.username}`}
                              className="text-foreground hover:text-primary group flex items-center gap-1 font-medium transition-colors"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              @{credential.data.username}
                              <ExternalLinkIcon className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                            </a>
                          ) : (credential.data.client as string) === "reddit" ? (
                            <a
                              href={`https://reddit.com/u/${(credential.data as any).username}`}
                              className="text-foreground hover:text-primary group flex items-center gap-1 font-medium transition-colors"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              u/{(credential.data as any).username}
                              <ExternalLinkIcon className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                            </a>
                          ) : (
                            <span className="text-foreground font-medium">
                              {(credential.data as any).name}
                            </span>
                          )}
                        </div>
                        {/* Email and Date - Stack on mobile, inline on desktop */}
                        <div className="text-muted-foreground flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:gap-4">
                          {(credential.data.client as string) !== "reddit" && (credential.data as any).email && (
                            <>
                              <span>{(credential.data as any).email}</span>
                              <span className="hidden sm:inline">•</span>
                            </>
                          )}
                          <span>Added {format(credential.createdAt, "MMM d, yyyy")}</span>
                          {credential.client === "linkedin" && (
                            <>
                              <span className="hidden sm:inline">•</span>
                              <LinkedInCountdown updatedAt={credential.updatedAt} />
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {/* Agent Selector */}
                    {hasAgents && (
                      <AgentCredentialSelector
                        credential={credential}
                        agents={user.agents.filter(
                          (agent: InferSelectModel<typeof agentsTable>) =>
                            agent.client === credential.client,
                        )}
                        connectedAgents={connectedAgents}
                        onAgentUpdate={async () => {
                          router.refresh()
                          window.location.reload()
                        }}
                      />
                    )}

                    {/* Start/Stop Button */}
                    {agentForButton && <StartStopButton agent={agentForButton} size="sm" />}

                    {/* View Button */}
                    {connectedAgents.length > 0 && !connectedAgents[0].isDraft && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          router.push(`/dashboard/agents/${connectedAgents[0].id}/analytics`)
                        }
                        className="h-9 min-w-[80px]"
                      >
                        <Eye className="mr-1 h-3.5 w-3.5" />
                        View
                      </Button>
                    )}

                    {/* Reauthenticate Button */}
                    {credential.client === "linkedin" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setReauthModalState({ open: true, credentialId: credential.id })
                        }
                        className={`h-9 min-w-[130px] ${
                          differenceInDays(new Date(), credential.updatedAt) >= 60
                            ? "border-red-600 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                            : ""
                        }`}
                      >
                        Reauthenticate
                      </Button>
                    )}

                    {/* Delete Button */}
                    <DeleteCredentialDialog
                      credId={credential.id}
                      setCredentials={setCredentials}
                      agents={user.agents}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
