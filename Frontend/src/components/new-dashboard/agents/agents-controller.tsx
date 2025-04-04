import { UserInfo } from "@/lib/database/user/getUserInfo"
import { cn } from "@/lib/utils"
import { AgentTypes } from "@/new-src/new-actions/types"
import React from "react"
import AgentCard, {
  AgentCardFooter,
  AgentCardHeader,
} from "../cards/agent-card"
import { LayoutContentCard } from "../layouts/layout-content"

export default function AgentsController({
  user,
  title,
  agents,
  agentStatus,
  background = "dark",
  rows = 2,
}: {
  user: UserInfo
  title?: string
  agents?: AgentTypes.AgentSchema[]
  agentStatus?: AgentTypes.AgentStatusSchema
  background?: "default" | "dark" | "transparent"
  rows?: 2 | 3 | 4
}) {
  return (
    <AgentsControllerBackground background={background}>
      {title && (
        <div className="flex flex-row items-center justify-between">
          <h2 className="text-lg font-medium">{title}</h2>
        </div>
      )}
      <div
        className={cn(
          `grid gap-4`,
          rows === 2 && "grid-cols-2",
          rows === 3 && "grid-cols-3",
          rows === 4 && "grid-cols-4"
        )}
      >
        {agents?.map((agent) => (
          <AgentCard key={agent.id} platform={"x"}>
            <AgentCardHeader
              user={user}
              name={agent.name}
              platform={"x"}
              status={agentStatus?.[agent.id] ? "running" : "stopped"}
              agentId={agent.id}
              userId={agent.userId}
              agents={agents}
              agentStatus={agentStatus}
            />
            <AgentCardFooter agentId={agent.id} />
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
