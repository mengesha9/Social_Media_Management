"use client"
import { UserInfo } from "@/types/user"
import fuzzysort from "fuzzysort"
import { InfoIcon, Mail } from "lucide-react"
import React, { useState, useEffect } from "react"
import AgentCard from "../agent/agent-card/agent-card"
import { AgentInfo } from "@/types/agent"
import { useRouter, useSearchParams } from "next/navigation"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { toast } from "@/utils/toast"
import { Button } from "@/components/ui/button"

interface AgentListClientProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
  searchTerm?: string
  selectedStatuses?: string[]
}

export default function AgentListClient({ user, searchTerm = "", selectedStatuses = [] }: AgentListClientProps) {
  const [filteredAgents, setFilteredAgents] = useState(user.agents)
  const [sendingTestEmails, setSendingTestEmails] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { handleStartAgent } = useAgentStatus()

  const handleSendTestEmails = async () => {
    setSendingTestEmails(true)
    try {
      const response = await fetch("/api/test-retention-emails", {
        method: "POST",
      })
      
      if (!response.ok) {
        throw new Error("Failed to send test emails")
      }
      
      const data = await response.json()
      
      toast({
        title: "Test emails sent",
        description: `Sent ${data.totalUsers} retention emails (${data.successCount} success, ${data.errorCount} errors)`,
        variant: "default",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to send test retention emails",
        variant: "destructive",
      })
    } finally {
      setSendingTestEmails(false)
    }
  }

  useEffect(() => {
    const trialSuccess = searchParams?.get("trial")
    if (trialSuccess === "success" && user.agents.length > 0) {
      const firstAgent = user.agents[0] as AgentInfo<{ withCredentials: true; withIsDraft: true }>
      
      // Check if agent is ready to start (not in draft mode and has credentials)
      const isAgentReady = !firstAgent.isDraft && firstAgent.credentials !== null

      if (isAgentReady) {
        handleStartAgent(firstAgent.id)

        toast({
          title: "Trial started successfully!",
          description: `Your agent "${firstAgent.name}" is now starting up.`,
          variant: "default",
        })
      } else {
        // Show appropriate message based on what's missing
        if (firstAgent.isDraft) {
          toast({
            title: "Trial started successfully!",
            description: `Please complete setting up your agent "${firstAgent.name}" before starting it.`,
            variant: "default",
          })
        } else if (!firstAgent.credentials) {
          toast({
            title: "Trial started successfully!",
            description: `Please connect your social media accounts for "${firstAgent.name}" before starting it.`,
            variant: "default",
          })
        }
      }

      const newUrl = new URL(window.location.href)
      newUrl.searchParams.delete("trial")
      router.replace(newUrl.pathname + (newUrl.search || ""))
    }
  }, [searchParams, user.agents, handleStartAgent, router])

  useEffect(() => {
    let agents = [...user.agents]
    
    // Apply status filter first
    if (selectedStatuses.length > 0) {
      agents = agents.filter((agent) => {
        // Check if agent matches any of the selected statuses
        return selectedStatuses.some(status => {
          switch (status) {
            case "running":
              return agent.status === "running" && !agent.isDraft
            case "stopped":
              return agent.status === "stopped" && !agent.isDraft
            case "completed":
              // Completed means non-draft agents
              return !agent.isDraft
            case "draft":
              return agent.isDraft
            default:
              return false
          }
        })
      })
    }
    
    // Then apply search filter
    const trimmedSearchTerm = searchTerm.trim().toLowerCase()
    if (trimmedSearchTerm.length > 0) {
      const filtered = fuzzysort.go(trimmedSearchTerm, agents, {
        keys: ["name"],
      })
      agents = filtered.map((result) => result.obj)
    }
    
    // Finally sort: running → stopped → draft
    const sortedAgents = agents.sort((a, b) => {
      // If one is draft and the other isn't, draft goes last
      if (a.isDraft !== b.isDraft) {
        return a.isDraft ? 1 : -1
      }
      
      // If both are not drafts, sort by status (running first, then stopped)
      if (!a.isDraft && !b.isDraft) {
        if (a.status === "running" && b.status !== "running") return -1
        if (a.status !== "running" && b.status === "running") return 1
      }
      
      // Otherwise maintain original order
      return 0
    })
    
    setFilteredAgents(sortedAgents)
  }, [searchTerm, user.agents, selectedStatuses])

  return (
    <div>
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {filteredAgents.length === 0 ? (
          <div className="col-span-full mt-8 sm:mt-12 flex flex-col items-center justify-center gap-2 px-4">
            <InfoIcon className="text-muted-foreground h-10 w-10 sm:h-12 sm:w-12" />
            <p className="text-base sm:text-lg font-medium text-center">No agents found</p>
            <p className="text-muted-foreground text-sm text-center">
              Try searching with a different name or description.
            </p>
          </div>
        ) : (
          filteredAgents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent as AgentInfo<{ withCredentials: true; withIsDraft: true }>}
              user={user}
            />
          ))
        )}
      </div>
    </div>
  )
}
