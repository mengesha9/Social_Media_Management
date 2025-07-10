import { buttonVariants } from "@/components/ui/button"
import { UserInfo } from "@/types/user"
import Link from "next/link"
import AgentCard from "../agent/agent-card/agent-card"
import AgentCardSkeleton from "../agent/agent-card/agent-card-skeleton"
import NoAgents from "../agent/no-agents"
import { AgentInfo } from "@/types/agent"

interface OverviewAgentListProps {
  user: UserInfo
  agents: AgentInfo[]
}

export default function OverviewAgentList({ user, agents }: OverviewAgentListProps) {
  return (
    <div className="bg-card flex flex-col rounded-lg border">
      <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
        <h2 className="text-lg font-medium">Your Agents</h2>
        {agents.length === 0 ? (
          <NoAgents
            className="!border-0"
            message="You haven't built or deployed any agents yet. Get started by creating your first Twitter agent and see the platform in action. More agent options are being added soon!"
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-4 2xl:grid-cols-3">
            {agents.slice(0, 6).map((agent) => {
                return <AgentCard key={agent.id} agent={agent} user={user} />
              })}
            </div>
            <div className="flex flex-col items-center gap-2">
              {agents.length > 6 && (
                <>
                  <Link
                    href="/dashboard/agents"
                    className={buttonVariants({
                      variant: "outline",
                      size: "lg",
                    })}
                  >
                    View all agents
                  </Link>

                  <p className="text-muted-foreground text-xs">
                    Showing 6 of {agents.length} agents.
                  </p>
                </>
              )}
            </div>
          </>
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
          {Array.from({ length: 3 }).map((_, index) => (
            <AgentCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  )
}
