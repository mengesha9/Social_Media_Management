"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Sparkles, Zap } from "lucide-react"
import React, { useState } from "react"
import { UserInfo } from "@/types/user"
import { useBilling } from "@flowglad/react"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"

interface CreateAgentButtonProps {
  client: "twitter" | "linkedin" | "reddit"
  user: UserInfo<{ withAgents: true }>
}

export default function CreateAgentButton({ client, user }: CreateAgentButtonProps) {
  const { currentSubscriptions } = useBilling()
  const [isLoading, setIsLoading] = useState<"engagement_only" | "full_access" | null>(null)
  const router = useRouter()

  const engagementAgentLimit =
    currentSubscriptions?.filter((subscription) =>
      subscription.subscriptionItems.some((item) => item.price?.slug?.includes("engagement_only")),
    ).length ?? 0
  const fullAccessAgentLimit =
    currentSubscriptions?.filter((subscription) =>
      subscription.subscriptionItems.some((item) => item.price?.slug?.includes("full_access")),
    ).length ?? 0
  const existingEngagementOnlyAgents =
    user.agents.filter((agent) => agent.type === "engagement_only").length ?? 0
  const existingFullAccessAgents =
    user.agents.filter((agent) => agent.type === "full_access").length ?? 0

  const handleCreateAgent = async (agentType: "engagement_only" | "full_access") => {
    try {
      setIsLoading(agentType)
      const { data, error } = await createNewAgent(client, agentType)
      if (error || !data) {
        toast({
          title: "Error",
          description: "Failed to create agent",
          variant: "destructive",
        })
        return
      }
      router.push(`/build-agent/${data.id}/setup`)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create agent",
        variant: "destructive",
      })
      return
    } finally {
      setIsLoading(null)
    }
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="relative flex h-auto flex-col items-center justify-center gap-3 p-4 text-center transition-shadow hover:shadow-md"
        >
          {client === "linkedin" && <LinkedinIcon className="h-20 w-20" />}
          {client === "reddit" && <RedditIcon className="h-20 w-20" />}
          {client === "twitter" && <TwitterIcon className="h-20 w-20" />}
          <span className="text-sm font-medium">
            {client.charAt(0).toUpperCase() + client.slice(1)}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <h4 className="text-sm font-medium">Choose Agent Type</h4>
            <p className="text-muted-foreground text-xs">
              Select the plan features for your {client} agent
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => handleCreateAgent("engagement_only")}
              loading={isLoading === "engagement_only"}
              disabled={
                existingEngagementOnlyAgents >= engagementAgentLimit || isLoading === "full_access"
              }
              variant="outline"
              className="flex h-12 items-center justify-start gap-2"
            >
              <Zap className="h-4 w-4" />
              <div className="flex flex-col items-start">
                <span className="text-sm font-medium">
                  Engagement Only ({existingEngagementOnlyAgents}/{engagementAgentLimit} used)
                </span>
                <span className="text-muted-foreground text-xs">Likes, replies, comments</span>
              </div>
            </Button>
            <Button
              onClick={() => handleCreateAgent("full_access")}
              loading={isLoading === "full_access"}
              disabled={
                existingFullAccessAgents >= fullAccessAgentLimit || isLoading === "engagement_only"
              }
              variant="outline"
              className="flex h-12 items-center justify-start gap-2"
            >
              <Sparkles className="h-4 w-4" />
              <div className="flex flex-col items-start">
                <span className="text-sm font-medium">
                  Full Access ({existingFullAccessAgents}/{fullAccessAgentLimit} used)
                </span>
                <span className="text-xs">Posts, quotes, scheduling & more</span>
              </div>
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
