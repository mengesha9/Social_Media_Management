"use client"

import StandardInput from "@/components/custom/standard-input"
import PageHeader from "@/components/interface/page-header"
import AgentCardSkeleton from "../agent/agent-card/agent-card-skeleton"
import { Button } from "@/components/ui/button"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { ChevronRightIcon } from "lucide-react"

export default function AgentsPageFullSkeleton() {
  return (
    <div className="flex flex-col">
      <PageHeader>Agents</PageHeader>
      <p className="text-muted-foreground text-sm -mt-3 mb-4">Manage and monitor your AI agents</p>
      <div className="space-y-4">
        {/* Search and button skeleton */}
        <div className="flex items-center justify-between gap-4">
          <StandardInput 
            placeholder="Search agents" 
            className="w-full md:w-64" 
            disabled 
            leftIconElement={MagnifyingGlassIcon}
          />
          <Button disabled>
            Build new Agent
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
        
        {/* Agent cards skeleton - only show 1 */}
        <div className="grid grid-cols-1 gap-2 md:gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          <AgentCardSkeleton />
        </div>
      </div>
    </div>
  )
}