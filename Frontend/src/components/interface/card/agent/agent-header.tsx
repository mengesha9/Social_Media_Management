"use client"

import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import getPublicUrl from "@/lib/getPublicUrl"
import {
  EllipsisVerticalIcon,
  Square2StackIcon,
  PlayIcon,
  StopIcon,
  TrashIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline"
import Image from "next/image"
import React from "react"
import { toast } from "@/hooks/use-toast"
import { Agent } from "@/lib/types/dbFetches"
import { useAgentStatus } from "@/context/agent-status-provider"
import { TriangleAlertIcon } from "lucide-react"
import { useDeleteAgent } from "@/features/agents/api/delete-agent"

// Map of platform names to their logo paths
const platformLogos: Record<string, string> = {
  twitter: `${getPublicUrl()}/branding/external/illustrations/x-illustration.svg`,
  x: `${getPublicUrl()}/branding/external/illustrations/x-illustration.svg`,
  linkedin: `${getPublicUrl()}/branding/external/illustrations/linkedin-illustration.svg`,
  facebook: `${getPublicUrl()}/branding/external/illustrations/facebook-illustration.svg`,
  discord: `${getPublicUrl()}/branding/external/illustrations/discord-illustration.svg`,
  telegram: `${getPublicUrl()}/branding/external/illustrations/telegram-illustration.svg`,
  instagram: `${getPublicUrl()}/branding/external/types/instagram.svg`,
  slack: `${getPublicUrl()}/branding/external/illustrations/slack.svg`,
}

// Map of platform names to their display names
const platformNames: Record<string, string> = {
  x: "X",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  discord: "Discord",
  telegram: "Telegram",
  instagram: "Instagram",
  slack: "Slack",
}

const AgentHeader = ({ agent }: { agent: Agent }) => {
  const { agentStatus, handleStatusChange, isLoading } = useAgentStatus()
  const deleteAgent = useDeleteAgent()

  // Get the first platform from the agent's platforms list
  const platform = agent.clients[0] || "x"
  const logoPath = platformLogos[platform] || "/branding/internal/logo.png"
  const isXPlatform = platform === "x" || platform === "twitter"

  const handleDelete = async () => {
    try {
      await deleteAgent.mutateAsync({ agentId: agent.id })
    } catch (error) {
      console.error("Failed to delete agent:", error)
    }
  }

  return (
    <SectionLayout
      flexDirection="row"
      horizontalPadding="none"
      className="justify-between"
    >
      <div className="relative w-12 h-14 rounded-lg overflow-hidden flex items-center justify-center">
        <Image
          src={logoPath}
          alt={`${platformNames[platform] || "AI"} Agent`}
          width={100}
          height={100}
          className={`object-contain ${!isXPlatform ? "opacity-40 grayscale" : ""}`}
        />
        {!isXPlatform && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xs font-medium text-gray-600">
              Coming Soon
            </span>
          </div>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon">
            <EllipsisVerticalIcon className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            className="focus:bg-red-500/5"
            onClick={handleDelete}
            disabled={deleteAgent.isPending}
          >
            <TrashIcon className="w-4 h-4 text-red-500 stroke-2" />
            <span className="text-red-500 font-medium">Delete</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <DropdownMenuItem className="cursor-default">
                <Square2StackIcon className="w-4 h-4" />
                <span className="flex-1">Clone</span>
                <ChevronRightIcon className="h-4 w-4 ml-2" />
              </DropdownMenuItem>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" sideOffset={-5} align="start">
              {Object.entries(platformNames).map(([key, name]) => (
                <DropdownMenuItem
                  key={key}
                  onClick={() => {
                    if (key === "x" || key === "twitter") {
                      window.location.href = `/dashboard/ai-agents/cloneModify/${agent.id}?platform=${key}`
                    }
                  }}
                  disabled={key !== "x" && key !== "twitter"}
                  className={
                    key !== "x" && key !== "twitter" ? "opacity-50" : ""
                  }
                >
                  <Image
                    src={platformLogos[key] || "/branding/internal/logo.png"}
                    alt={name}
                    width={16}
                    height={16}
                    className={`mr-2 ${key !== "x" && key !== "twitter" ? "grayscale" : ""}`}
                  />
                  <span>{name} Agent</span>
                  {key !== "x" && key !== "twitter" && (
                    <span className="ml-2 text-xs text-gray-500">
                      Coming Soon
                    </span>
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenuSeparator />

          {isXPlatform && (
            <>
              {agentStatus[agent.id] === null ? (
                <DropdownMenuItem
                  disabled={true}
                  className="focus:bg-red-500/5"
                  onClick={() => handleStatusChange(agent.id, true)}
                >
                  <TriangleAlertIcon className="w-4 h-4 text-red-600 stroke-2" />
                  <span className="text-red-600 font-medium">Error</span>
                </DropdownMenuItem>
              ) : agentStatus[agent.id] === false ? (
                <DropdownMenuItem
                  disabled={isLoading === agent.id}
                  className="focus:bg-green-600/5"
                  onClick={() => handleStatusChange(agent.id, true)}
                >
                  <PlayIcon className="w-4 h-4 text-green-600 stroke-2" />
                  <span className="text-green-600 font-medium">Start</span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  disabled={isLoading === agent.id}
                  className="focus:bg-red-500/5"
                  onClick={() => handleStatusChange(agent.id, false)}
                >
                  <StopIcon className="w-4 h-4 text-red-500 stroke-2" />
                  <span className="text-red-500 font-medium">Stop</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </SectionLayout>
  )
}

export default AgentHeader
