"use client"
import React, { useState } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { ChevronDownIcon, UserIcon, XIcon } from "lucide-react"
import { updateAgentCredentials } from "@/mutations/credentials/updateAgentCredentials"
import { removeAgentCredentials } from "@/mutations/credentials/removeAgentCredentials"
import { toast } from "@/utils/toast"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { Badge } from "@/components/ui/badge"
import { credentialsTable, agentsTable, InferSelectModel } from "@squib/db"
import StartStopButton from "@/features/agent/start-stop-button"

type Agent = InferSelectModel<typeof agentsTable> & {
  credentials: InferSelectModel<typeof credentialsTable> | null
}

interface AgentCredentialSelectorProps {
  credential: InferSelectModel<typeof credentialsTable>
  agents: Agent[]
  connectedAgents: Agent[]
  onAgentUpdate: () => Promise<void>
}

export default function AgentCredentialSelector({
  credential,
  agents,
  connectedAgents,
  onAgentUpdate,
}: AgentCredentialSelectorProps) {
  const [isLoading, setIsLoading] = useState(false)
  const { agentStatus, handleStopAgent } = useAgentStatus()
  
  const availableAgents = agents.filter((agent) => 
    !agent.credentialsId || agent.credentialsId === credential.id
  )

  const handleAgentSelect = async (agentId: string) => {
    const agent = agents.find(a => a.id === agentId)
    if (!agent) return

    setIsLoading(true)
    
    // Check if this agent is running
    const status = agentStatus?.find((s) => s.id === agentId)?.status
    if (status === "running") {
      toast({
        title: "Agent is running",
        description: "Please stop the agent before changing credentials",
        variant: "destructive",
      })
      setIsLoading(false)
      return
    }

    // Check if another agent with different credentials needs to be stopped
    const otherRunningAgent = agents.find((a) => 
      a.credentialsId && 
      a.credentialsId !== credential.id && 
      agentStatus?.find((s) => s.id === a.id)?.status === "running"
    )

    if (otherRunningAgent && agent.credentialsId !== credential.id) {
      toast({
        title: "Stopping other agent",
        description: `Stopping ${otherRunningAgent.name} to assign credentials to ${agent.name}`,
      })
      await handleStopAgent(otherRunningAgent.id)
    }

    const { error } = await updateAgentCredentials(agentId, credential.id)
    
    if (error) {
      toast({
        title: "Error",
        description: "Failed to update agent credentials",
        variant: "destructive",
      })
    } else {
      const platformName = credential.data.client === "twitter" ? "X" : credential.data.client === "linkedin" ? "LinkedIn" : "Reddit"
      toast({
        title: "Success",
        description: `Assigned ${platformName} account to ${agent.name}`,
      })
      // Refresh the data
      await onAgentUpdate()
    }
    
    setIsLoading(false)
  }

  const handleRemoveAgent = async (agentId: string) => {
    const agent = connectedAgents.find(a => a.id === agentId)
    if (!agent) return

    setIsLoading(true)
    
    // Check if this agent is running
    const status = agentStatus?.find((s) => s.id === agentId)?.status
    if (status === "running") {
      toast({
        title: "Agent is running", 
        description: "Please stop the agent before removing credentials",
        variant: "destructive",
      })
      setIsLoading(false)
      return
    }

    const { error } = await removeAgentCredentials(agentId)
    
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: `Removed credentials from ${agent.name}`,
      })
      // Refresh the data
      await onAgentUpdate()
    }
    
    setIsLoading(false)
  }

  // Show dropdown for selection even when agents are connected
  if (connectedAgents.length === 0) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-9 min-w-[140px] gap-1 text-muted-foreground"
            disabled={isLoading || availableAgents.length === 0}
          >
            <UserIcon className="h-3 w-3" />
            {availableAgents.length === 0 ? "No agents" : "Select agent"}
            <ChevronDownIcon className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80">
          {availableAgents.length === 0 ? (
            <div className="px-2 py-3 text-sm text-muted-foreground text-center">
              No {credential.client === "twitter" ? "X" : credential.client === "linkedin" ? "LinkedIn" : "Reddit"} agents available
            </div>
          ) : (
            availableAgents.map((agent) => (
              <DropdownMenuItem
                key={agent.id}
                onClick={() => handleAgentSelect(agent.id)}
                disabled={isLoading}
              >
                <UserIcon className="h-4 w-4 mr-2" />
                <span className="flex-1">{agent.name}</span>
                {agent.credentialsId === credential.id && (
                  <Badge variant="secondary" className="ml-2 h-5 text-xs">
                    Current
                  </Badge>
                )}
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  // Show connected agents with dropdown
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          className="h-9 min-w-[140px] gap-1"
          disabled={isLoading}
        >
          {connectedAgents.length > 0 ? (
            <>
              <UserIcon className="h-3 w-3" />
              <span className="max-w-[120px] truncate">
                {connectedAgents.map(a => a.name).join(", ")}
              </span>
            </>
          ) : (
            <>
              <UserIcon className="h-3 w-3" />
              Select agent
            </>
          )}
          <ChevronDownIcon className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80">
        {connectedAgents.length > 0 && (
          <>
            <div className="px-2 py-1.5 text-sm font-medium">Connected agents</div>
            {connectedAgents.map((agent) => {
              const status = agentStatus?.find((s) => s.id === agent.id)?.status
              const isRunning = status === "running"
              
              return (
                <div key={agent.id} className="px-2 py-2 text-sm flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 flex-1 min-w-0">
                    <UserIcon className="h-3.5 w-3.5 flex-shrink-0" />
                    <span className="truncate">{agent.name}</span>
                  </span>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {isRunning && (
                      <Badge variant="default" className="h-5 text-xs bg-green-600 hover:bg-green-700">
                        Running
                      </Badge>
                    )}
                    <StartStopButton agent={agent} size="sm" />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 hover:bg-destructive/10"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        handleRemoveAgent(agent.id)
                      }}
                      disabled={isLoading}
                      title="Disconnect credentials from this agent"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </>
        )}
        
        {availableAgents.filter(a => !connectedAgents.find(c => c.id === a.id)).length > 0 && (
          <>
            {connectedAgents.length > 0 && <DropdownMenuSeparator />}
            <div className="px-2 py-1.5 text-xs text-muted-foreground">
              {connectedAgents.length > 0 ? "Add agent" : "Available agents"}
            </div>
            {availableAgents
              .filter(a => !connectedAgents.find(c => c.id === a.id))
              .map((agent) => (
                <DropdownMenuItem
                  key={agent.id}
                  onClick={() => handleAgentSelect(agent.id)}
                  disabled={isLoading}
                >
                  <UserIcon className="h-4 w-4 mr-2" />
                  {agent.name}
                </DropdownMenuItem>
              ))}
          </>
        )}
        
        {availableAgents.length === 0 && connectedAgents.length === 0 && (
          <div className="px-2 py-3 text-sm text-muted-foreground text-center">
            No {credential.client === "twitter" ? "X" : credential.client === "linkedin" ? "LinkedIn" : "Reddit"} agents available
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}