import React, { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { toast } from "@/utils/toast"
import { updateAgentCredentials } from "@/mutations/credentials/updateAgentCredentials"
import { CheckCircle2Icon, AtSignIcon, MailIcon, Loader2Icon, AlertCircleIcon } from "lucide-react"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/utils/ui/utils"

export default function CredentialSelector() {
  const { agentData, user, setAgentData } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()
  const platformCredentials = user.credentials.filter(
    (credential) => credential.client === agentData.client,
  )
  const [isLoading, setIsLoading] = useState(false)
  const [selectedId, setSelectedId] = useState(agentData.credentialsId)
  
  const isAgentRunning = agentStatus?.find((status) => status.id === agentData.id)?.status === "running"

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
    <div className="rounded-xl border bg-card overflow-hidden">
      <div className="bg-muted/30 border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold flex items-center gap-2">
              {agentData.client === "twitter" ? "X" : "LinkedIn"} Account
              {platformCredentials.length > 0 && (
                <Badge variant="secondary" className="font-normal">
                  {platformCredentials.length} {platformCredentials.length === 1 ? "account" : "accounts"}
                </Badge>
              )}
            </h3>
            <p className="text-sm text-muted-foreground mt-0.5">
              Select which account this persona should use
            </p>
          </div>
          {isAgentRunning && (
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-500">
              <AlertCircleIcon className="h-4 w-4" />
              <span className="text-xs font-medium">Agent running</span>
            </div>
          )}
        </div>
      </div>
      
      <div className="divide-y">
        {platformCredentials.map((credential, index) => {
          const isSelected = credential.id === selectedId
          const isCurrentlyActive = credential.id === agentData.credentialsId
          const dataClient = credential.data.client
          
          return (
            <div
              key={credential.id}
              onClick={() => handleCredentialSelect(credential.id)}
              className={cn(
                "group relative flex items-center gap-4 px-6 py-4 transition-all cursor-pointer",
                "hover:bg-muted/50",
                isSelected && "bg-primary/5 hover:bg-primary/10",
                isLoading && credential.id !== selectedId && "opacity-50 cursor-not-allowed"
              )}
            >
              {/* Selection indicator */}
              <div className="flex-shrink-0">
                <div className={cn(
                  "h-5 w-5 rounded-full border-2 transition-all duration-200 flex items-center justify-center",
                  isSelected 
                    ? "border-primary bg-primary" 
                    : "border-muted-foreground/30 group-hover:border-muted-foreground/50"
                )}>
                  {isSelected && (
                    isLoading && credential.id === selectedId ? (
                      <Loader2Icon className="h-3 w-3 text-primary-foreground animate-spin" />
                    ) : (
                      <CheckCircle2Icon className="h-3 w-3 text-primary-foreground" />
                    )
                  )}
                </div>
              </div>

              {/* Account info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex items-center gap-2 font-medium",
                    !isSelected && "text-foreground/90"
                  )}>
                    <AtSignIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <span className="truncate">
                      {dataClient === "twitter" ? credential.data.username : credential.data.name}
                    </span>
                  </div>
                  {isCurrentlyActive && (
                    <Badge variant="default" className="h-5 text-xs">
                      Active
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <MailIcon className="h-4 w-4 text-muted-foreground/70 flex-shrink-0" />
                  <span className="text-sm text-muted-foreground truncate">
                    {credential.data.email}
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
