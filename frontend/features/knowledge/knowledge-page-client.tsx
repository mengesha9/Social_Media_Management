"use client"
import React, { useEffect, useState } from "react"
import { UserInfo } from "@/types/user"
import { ChevronDown, BrainIcon, Check, BookOpenIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import KnowledgeContent from "./knowledge-content"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useRouter, useSearchParams } from "next/navigation"

interface KnowledgePageClientProps {
  user: UserInfo<{ withAgents: true; withCharacters: true }>
}

export default function KnowledgePageClient({ user }: KnowledgePageClientProps) {
  const agents = user.agents || []
  
  // Filter out draft agents
  const activeAgents = agents.filter(agent => !agent.isDraft)
  
  // State for selected agent
  const router = useRouter()
  const searchParams = useSearchParams()
  const agentParam = searchParams?.get("agentId")
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    activeAgents.length > 0 ? activeAgents[0].id : ""
  )

  useEffect(() => {
    if (agentParam && activeAgents.some((agent) => agent.id === agentParam)) {
      setSelectedAgentId(agentParam)
    }
  }, [agentParam, activeAgents])
  
  const selectedAgent = activeAgents.find(agent => agent.id === selectedAgentId)

  const handleAgentSelect = (agentId: string) => {
    setSelectedAgentId(agentId)
    router.replace(`?agentId=${agentId}`, { scroll: false })
  }

  if (activeAgents.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold">Knowledge Base</h2>
          <p className="text-muted-foreground text-sm mt-1">Manage your agents' knowledge, memories, and training data</p>
        </div>
        <div className="flex h-[60vh] flex-col items-center justify-center rounded-lg border bg-background-elevated">
          <BrainIcon className="mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="mb-2 text-xl font-semibold">No Active Agents</h3>
          <p className="text-muted-foreground">Complete setting up your agents to manage their knowledge base.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Knowledge Base</h2>
        <p className="text-muted-foreground text-sm mt-1">Manage your agents' knowledge, memories, and training data</p>
      </div>

      {/* {selectedAgent?.client === "twitter" && (
        <Alert className="border-primary/20 bg-primary/5">
          <AlertTitle className="flex items-center gap-2 text-sm">
            <BookOpenIcon className="h-4 w-4" />
            Twitter grounding enabled
          </AlertTitle>
          <AlertDescription className="text-xs text-muted-foreground">
            Tweets generated with knowledge grounding will include [KB#] markers. Keep your approved documents up to date and re-index them after making edits so citations stay accurate.
          </AlertDescription>
        </Alert>
      )} */}

      {/* Agent Filter */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="w-full sm:w-[250px] justify-between">
              <span className="truncate">{selectedAgent?.name || "Select agent"}</span>
              <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-full sm:w-[250px]">
            {activeAgents.map(agent => (
              <DropdownMenuItem
                key={agent.id}
                onClick={() => handleAgentSelect(agent.id)}
              >
                <Check className={`mr-2 h-4 w-4 ${selectedAgentId === agent.id ? 'opacity-100' : 'opacity-0'}`} />
                <span className="truncate">{agent.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Knowledge Content */}
      {selectedAgent && (
        <KnowledgeContent 
          key={selectedAgent.id}
          agentId={selectedAgent.id} 
          agentName={selectedAgent.name}
          userId={user.id}
          userPlan={user.plan}
          userCharacters={user.characters}
        />
      )}
    </div>
  )
}