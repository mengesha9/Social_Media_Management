"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { UserInfo } from "@/types/user"
import { format } from "date-fns"
import { InfoIcon, PlusIcon, RepeatIcon } from "lucide-react"
import React, { useState } from "react"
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

export default function CredentialsSettings({
  user: initialUser,
}: {
  user: UserInfo<{ withCredentials: true; withAgents: true }>
}) {
  const [user] = useState(initialUser)
  const [credentials, setCredentials] = useState(user.credentials)
  const [isAddTwitterAccountDialogOpen, setIsAddTwitterAccountDialogOpen] = useState(false)
  const router = useRouter()
  const { agentStatus } = useAgentStatus()

  const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID!
  // const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/linkedin/callback`
  const redirectUri = `http://localhost:3001/api/linkedin/callback`
  const scope = "openid profile w_member_social email"
  const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}`

  const hasAgents = user.agents && user.agents.length > 0

  return (
    <div className="flex flex-col gap-6">
      <AddTwitterAccountDialog
        existingCredentials={credentials}
        updateCredentials={setCredentials}
        isOpen={isAddTwitterAccountDialogOpen}
        setIsOpen={setIsAddTwitterAccountDialogOpen}
      />
      
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-medium">Platform Accounts</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Connect your social media accounts and assign them to AI agents
            </p>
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
              You don't have any AI agents yet. Create an agent first to assign platform accounts to it.
            </AlertDescription>
          </Alert>
        )}
      </div>

      <div className="rounded-lg border">
        <table className="w-full">
          <thead className="border-b bg-muted/30">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-medium">Platform</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Account</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Email</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Added</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Agent</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
              <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {credentials.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-muted-foreground">No platform accounts connected yet</p>
                    <p className="text-sm text-muted-foreground">
                      Add a Twitter or LinkedIn account to get started
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              credentials.map((credential) => {
                const connectedAgents = hasAgents
                  ? user.agents.filter((agent) => agent.credentialsId === credential.id)
                  : []
                const activeAgent = connectedAgents.find(
                  (agent) => agentStatus?.find((s) => s.id === agent.id)?.status === "running"
                )
                
                // Find any connected agent for the start/stop button
                const agentForButton = activeAgent || connectedAgents[0]

                return (
                  <tr className="border-b last:border-0 hover:bg-muted/10" key={credential.id}>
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
                            className="text-foreground hover:text-primary group flex items-center gap-2 transition-colors duration-75 font-medium"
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
                      <span className="text-muted-foreground text-sm">
                        {credential.data.email}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-left align-middle">
                      <span className="text-sm text-muted-foreground">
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
                          }}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      {agentForButton ? (
                        <StartStopButton 
                          agent={{
                            ...agentForButton,
                            credentials: credential
                          }} 
                          className="w-24" 
                        />
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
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