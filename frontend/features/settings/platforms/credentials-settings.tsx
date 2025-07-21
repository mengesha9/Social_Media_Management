"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { UserInfo } from "@/types/user"
import { format } from "date-fns"
import { InfoIcon, PlusIcon, RepeatIcon, SearchIcon } from "lucide-react"
import React, { useState, useMemo } from "react"
import AddTwitterAccountDialog from "./add-twitter-account-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import HoverArrow from "@/components/custom/hover-arrow"
import EditTwitterDialog from "./edit-twitter-dialog"
import { credentialsTable, InferSelectModel, TwitterCredentials } from "@squib/db"
import DeleteCredentialDialog from "./delete-credential-dialog"
import { useRouter } from "next/navigation"
import { Alert, AlertDescription } from "@/components/ui/alert"
import AgentCredentialSelector from "./agent-credential-selector"
import StartStopButton from "@/features/agent/start-stop-button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { Input } from "@/components/ui/input"

export default function CredentialsSettings({
  user: initialUser,
}: {
  user: UserInfo<{ withCredentials: true; withAgents: true }>
}) {
  const [user] = useState(initialUser)
  const [credentials, setCredentials] = useState(user.credentials)
  const [isAddTwitterAccountDialogOpen, setIsAddTwitterAccountDialogOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const router = useRouter()
  const { agentStatus } = useAgentStatus()

  const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID!
  let redirectUrl = "http://localhost:3001"
  if (process.env.NEXT_PUBLIC_APP_URL) {
    redirectUrl = process.env.NEXT_PUBLIC_APP_URL
  } else {
    console.error("NEXT_PUBLIC_APP_URL is not set")
  }

  // const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/linkedin/callback`
  const redirectUri = `${redirectUrl}/api/linkedin/callback`
  const scope = "openid profile w_member_social email"
  const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}`

  const hasAgents = user.agents && user.agents.length > 0

  // Filter credentials based on search query
  const filteredCredentials = useMemo(() => {
    if (!searchQuery) return credentials

    const query = searchQuery.toLowerCase()
    return credentials.filter((credential) => {
      const platformName = credential.client === "twitter" ? "x" : "linkedin"
      const accountName =
        credential.data.client === "twitter" ? credential.data.username : credential.data.name
      const email = credential.data.email || ""

      return (
        platformName.includes(query) ||
        accountName?.toLowerCase().includes(query) ||
        email.toLowerCase().includes(query)
      )
    })
  }, [credentials, searchQuery])

  return (
    <div className="flex flex-col gap-6">
      <AddTwitterAccountDialog
        existingCredentials={credentials}
        updateCredentials={setCredentials}
        isOpen={isAddTwitterAccountDialogOpen}
        setIsOpen={setIsAddTwitterAccountDialogOpen}
      />

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="relative w-80">
            <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
            <Input
              placeholder="Search platforms..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                <PlusIcon className="h-4 w-4" />
                Add account
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setIsAddTwitterAccountDialogOpen(true)}>
                <TwitterIcon className="h-4 w-4" />
                Twitter
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(linkedinAuthUrl)}>
                <LinkedinIcon className="h-4 w-4" />
                LinkedIn
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {!hasAgents && (
          <Alert className="border-muted-foreground/20">
            <InfoIcon className="h-4 w-4" />
            <AlertDescription>
              You don't have any AI agents yet. Create an agent first to assign platform accounts to
              it.
            </AlertDescription>
          </Alert>
        )}
      </div>

      <div className="rounded-lg border">
        <table className="w-full table-fixed">
          <thead className="bg-muted/30 border-b">
            <tr>
              <th className="w-[140px] px-4 py-3 text-left text-sm font-medium">Platform</th>
              <th className="w-[200px] px-4 py-3 text-left text-sm font-medium">Account</th>
              <th className="w-[250px] px-4 py-3 text-left text-sm font-medium">Email</th>
              <th className="w-[100px] px-4 py-3 text-left text-sm font-medium">Added</th>
              <th className="w-[150px] px-4 py-3 text-left text-sm font-medium">Agent</th>
              <th className="w-[120px] px-4 py-3 text-left text-sm font-medium">Status</th>
              <th className="w-[140px] px-4 py-3 text-right text-sm font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredCredentials.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-muted-foreground">
                      {credentials.length === 0
                        ? "No platform accounts connected yet"
                        : "No platforms found matching your search"}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {credentials.length === 0
                        ? "Add a Twitter or LinkedIn account to get started"
                        : "Try a different search term"}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredCredentials.map((credential) => {
                const connectedAgents = hasAgents
                  ? user.agents.filter((agent) => agent.credentialsId === credential.id)
                  : []
                const activeAgent = connectedAgents.find(
                  (agent) => agentStatus?.find((s) => s.id === agent.id)?.status === "running",
                )

                // Find any connected agent for the start/stop button
                const agentForButton = activeAgent || connectedAgents[0]

                return (
                  <tr className="hover:bg-muted/10 border-b last:border-0" key={credential.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="text-muted-foreground w-fit rounded-md border p-2">
                          {credential.client === "twitter" ? (
                            <TwitterIcon className="h-4 w-4" />
                          ) : (
                            <LinkedinIcon className="h-4 w-4" />
                          )}
                        </div>
                        <span className="text-sm font-medium">
                          {credential.client === "twitter" ? "X" : "LinkedIn"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <span className="flex items-center gap-1 text-sm">
                        {credential.data.client === "twitter" ? (
                          <a
                            href={`https://x.com/${credential.data.username}`}
                            className="text-foreground hover:text-primary group flex items-center gap-2 font-medium transition-colors duration-75"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            @{credential.data.username}
                            <HoverArrow />
                          </a>
                        ) : (
                          <span className="font-medium">{credential.data.name}</span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <span className="text-muted-foreground text-sm">{credential.data.email}</span>
                    </td>
                    <td className="px-4 py-3 text-left align-middle">
                      <span className="text-muted-foreground text-sm">
                        {format(credential.createdAt, "MMM d")}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      {hasAgents && (
                        <AgentCredentialSelector
                          credential={credential}
                          agents={user.agents.filter((agent) => agent.client === credential.client)}
                          connectedAgents={connectedAgents}
                          onAgentUpdate={async () => {
                            // Refresh the page to get updated data
                            router.refresh()
                            // Force a hard refresh if needed
                            window.location.reload()
                          }}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      {agentForButton ? (
                        <StartStopButton agent={agentForButton} className="w-24" />
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="flex items-center justify-end gap-1">
                        {credential.client === "twitter" && (
                          <EditTwitterDialog
                            credential={
                              credential as InferSelectModel<typeof credentialsTable> & {
                                data: TwitterCredentials
                              }
                            }
                            updateCredentials={setCredentials}
                          />
                        )}
                        {credential.client === "linkedin" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0"
                            onClick={() => router.push(linkedinAuthUrl)}
                          >
                            <RepeatIcon className="h-4 w-4" />
                          </Button>
                        )}
                        <DeleteCredentialDialog
                          credId={credential.id}
                          setCredentials={setCredentials}
                          agents={user.agents}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
