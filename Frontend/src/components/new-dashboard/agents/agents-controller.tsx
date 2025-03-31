"use client"

import { cn } from "@/lib/utils"
import { Agent, AgentStatus } from "@/new-src/actions/types/agent"
import { CheckIcon, SlidersHorizontalIcon } from "lucide-react"
import React, { useState } from "react"
import AgentCard, {
  AgentCardFooter,
  AgentCardHeader,
} from "../cards/agent-card"
import { LayoutContentCard } from "../layouts/layout-content"
import { Button } from "../ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu"
import { IconInput } from "../ui/input"

export default function AgentsController({
  title,
  agents,
  agentStatus,
  background = "dark",
  filters = false,
  filterPlaceholder = "Search",
  rows = 2,
}: {
  title?: string
  agents?: Agent[]
  agentStatus?: AgentStatus
  background?: "default" | "dark" | "transparent"
  filters?: boolean
  filterPlaceholder?: string
  rows?: 2 | 3 | 4
}) {
  const [search, setSearch] = useState("")
  const [filterSelected, setFilterSelected] = useState("")

  const filterOptions = ["Running", "Stopped"]

  const handleFilterSelected = (filter: string) => {
    if (filter === filterSelected) {
      setFilterSelected("")
    } else {
      setFilterSelected(filter)
    }
  }

  const filteredAgents = agents?.filter((agent) => {
    const matchesSearch = agent.name
      .toLowerCase()
      .includes(search.toLowerCase())
    const matchesStatus =
      filterSelected === "Running"
        ? agentStatus?.[agent.id] === true
        : filterSelected === "Stopped"
          ? agentStatus?.[agent.id] === false
          : true
    return matchesSearch && matchesStatus
  })

  return (
    <AgentsControllerBackground background={background}>
      <div className="flex flex-row items-center justify-between">
        <h2 className="text-lg font-medium">{title}</h2>
        {filters && (
          <div
            className={cn(
              "flex flex-row items-center gap-2 flex-1",
              !title && "justify-between"
            )}
          >
            <AgentsControllerFilterDropdown
              filterPlaceholder="Agent Status"
              filterIcon={SlidersHorizontalIcon}
              filterOptions={filterOptions}
              filterSelected={filterSelected}
              setFilterSelected={handleFilterSelected}
            />
            <IconInput
              placeholder={filterPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>
      <div
        className={cn(
          `grid gap-4`,
          rows === 2 && "grid-cols-2",
          rows === 3 && "grid-cols-3",
          rows === 4 && "grid-cols-4"
        )}
      >
        {filteredAgents?.map((agent) => (
          <AgentCard key={agent.id} platform={"x"}>
            <AgentCardHeader
              name={agent.name}
              platform={"x"}
              status={agentStatus?.[agent.id] ? "running" : "stopped"}
            />
            <AgentCardFooter />
          </AgentCard>
        ))}
      </div>
    </AgentsControllerBackground>
  )
}

function AgentsControllerBackground({
  children,
  background,
}: {
  children: React.ReactNode
  background: "default" | "dark" | "transparent"
}) {
  if (background === "transparent") {
    return <>{children}</>
  }

  return (
    <LayoutContentCard variant={background} className="flex flex-col gap-4">
      {children}
    </LayoutContentCard>
  )
}

function AgentsControllerFilterDropdown({
  filterPlaceholder = "Filter",
  filterIcon = SlidersHorizontalIcon,
  filterOptions,
  filterSelected,
  setFilterSelected,
}: {
  filterPlaceholder: string
  filterIcon: React.ElementType
  filterOptions: string[]
  filterSelected: string
  setFilterSelected: (filter: string) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          {React.createElement(filterIcon, {
            className: "w-4 h-4",
          })}
          <span className="font-medium">
            {filterSelected || filterPlaceholder}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuLabel className="text-sm font-medium">
          {filterPlaceholder}
        </DropdownMenuLabel>
        {filterOptions.map((option) => (
          <DropdownMenuItem
            key={option}
            onClick={() => setFilterSelected(option)}
          >
            {option}
            {filterSelected === option && <CheckIcon className="w-4 h-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
