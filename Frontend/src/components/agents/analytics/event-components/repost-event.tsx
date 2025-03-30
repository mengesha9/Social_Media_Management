import Avatar from "@/components/interface/avatar/avatar"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { AgentAction, RepostActionData } from "@/lib/types/agent"
import { getTwitterProfileImageUrl } from "@/lib/utils/twitter-utils"
import React from "react"
import EventTimestamp from "./event-timestamp"

export default function RepostEvent({
  action,
}: {
  action: AgentAction & { data: RepostActionData }
}) {
  const { agentData, agentStatus } = useAgentAnalytics()

  return (
    <div className="flex gap-2">
      <div className="flex flex-col gap-2 flex-shrink-0 items-center">
        <Avatar
          initials={agentData.name[0].toUpperCase()}
          onlineStatus={!!agentStatus}
        />
        <div className="h-1/2 w-0.5 bg-border rounded-full" />
      </div>
      <div className="flex flex-col">
        <EventTimestamp createdAt={action.createdAt} />
        <div className="text-muted-foreground mb-2 flex gap-1">
          <span className="text-black font-medium">{agentData.name}</span>
          reposted
        </div>
        <div className="flex gap-2 rounded-md shadow p-2 border flex-col">
          <a
            href={`https://x.com/${action.data.postAuthorId}`}
            target="_blank"
            className="flex gap-2 items-center group"
          >
            <Avatar
              initials={action.data.postAuthorId[0].toUpperCase()}
              onlineStatus={null}
              src={getTwitterProfileImageUrl(action.data.postAuthorId)}
            />

            <span className="text-sm font-medium group-hover:underline">
              @{action.data.postAuthorId}
            </span>
          </a>
          <p className="text-sm">{action.data.postContent}</p>
        </div>
      </div>
    </div>
  )
}
