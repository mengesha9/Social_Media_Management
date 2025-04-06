import { buttonVariants } from "@/components/ui/button"
import { UserInfo } from "@/types/user"
import Link from "next/link"
import AgentCard from "../agent/agent-card/agent-card"
import AgentCardSkeleton from "../agent/agent-card/agent-card-skeleton"

interface OverviewAgentListProps {
  user: UserInfo
}

export default function OverviewAgentList({ user }: OverviewAgentListProps) {
  return (
    <div className="bg-background-secondary flex flex-col rounded-lg border">
      <div className="flex flex-col gap-4 p-4">
        <h2 className="text-lg font-medium">Your Agents</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {user.agents.slice(0, 6).map((agent) => (
            <AgentCard key={agent.id} agent={agent} user={user} />
          ))}
        </div>
        <div className="flex flex-col items-center gap-2">
          {user.agents.length > 6 && (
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
                Showing 6 of {user.agents.length} agents.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function OverviewAgentListSkeleton() {
  return (
    <div className="bg-background-secondary flex flex-col rounded-lg border">
      <div className="flex flex-col gap-4 p-4">
        <h2 className="text-lg font-medium">Your Agents</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <AgentCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  )
}
