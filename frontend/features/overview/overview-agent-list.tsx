import { UserInfo } from "@/types/user"
import AgentCardSkeleton from "../agent/agent-card/agent-card-skeleton"
import NoAgents from "../agent/no-agents"
import OverviewAgentListClient from "./overview-agent-list-client"

interface OverviewAgentListProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
}

export default function OverviewAgentList({ user }: OverviewAgentListProps) {
  return (
    <div className="bg-card flex flex-col rounded-lg border">
      <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
        {user.agents.length === 0 ? (
          <>
            <h2 className="text-lg font-medium">Your Agents</h2>
            <NoAgents
              className="!border-0"
              message="You haven't built or deployed any agents yet. Get started by creating your first AI agent and see the platform in action."
            />
          </>
        ) : (
          <OverviewAgentListClient user={user} />
        )}
      </div>
    </div>
  )
}

export function OverviewAgentListSkeleton() {
  return (
    <div className="bg-card flex flex-col rounded-lg border">
      <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
        <h2 className="text-lg font-medium">Your Agents</h2>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-4 2xl:grid-cols-3">
          <AgentCardSkeleton />
        </div>
      </div>
    </div>
  )
}
