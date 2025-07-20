import React, { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { toast } from "@/utils/toast"
import { updateAgentCredentials } from "@/mutations/credentials/updateAgentCredentials"
import { MailIcon, UserIcon } from "lucide-react"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"

export default function CredentialSelector() {
  const { agentData, user, setAgentData } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()
  const platformCredentials = user.credentials.filter(
    (credential) => credential.client === agentData.client,
  )
  const [isLoading, setIsLoading] = useState(false)
  
  const isAgentRunning = agentStatus?.find((status) => status.id === agentData.id)?.status === "running"

  const handleCredentialSelect = async (credentialId: string) => {
    setIsLoading(true)
    const { foundCredentials, error } = await updateAgentCredentials(agentData.id, credentialId)
    if (error || !foundCredentials) {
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
    <div className="flex flex-col gap-4 rounded-md border p-6">
      <h3 className="font-medium">
        Select {agentData.client === "twitter" ? "X" : "LinkedIn"} account
      </h3>
      <div className="flex flex-col gap-2">
        {platformCredentials.map((credential) => {
          const isSelected = credential.id === agentData.credentialsId
          const dataClient = credential.data.client
          return (
            <div
              key={credential.id}
              onClick={() => handleCredentialSelect(credential.id)}
              className={`${isLoading ? "pointer-events-none opacity-50" : ""} flex w-full items-start gap-3 rounded-md border px-3 py-3 transition-all duration-75 ${isSelected ? "bg-muted pointer-events-none" : "hover:bg-muted bg-background-elevated cursor-pointer"}`}
            >
              <div
                className={`${isSelected ? "bg-primary-background border-primary-border" : "bg-muted border-border"} mt-1 h-3 w-3 flex-shrink-0 rounded-full border`}
              />
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
                <span className="flex items-center gap-1 text-sm">
                  <UserIcon className="size-4 flex-shrink-0" />
                  {dataClient === "twitter" ? `@${credential.data.username}` : credential.data.name}
                </span>
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <MailIcon className="size-4 flex-shrink-0" />
                  {dataClient === "twitter" ? credential.data.email : credential.data.email}
                </span>
                {isSelected && (
                  <span className="text-muted-foreground text-xs sm:text-sm">(Currently selected)</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
