import Separator from "@/components/interface/separator/separator"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAgentStatus } from "@/context/agent-status-provider"
import { Agent } from "@/lib/types/dbFetches"
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline"
import Link from "next/link"

export default function DialogStopAgent({
  open,
  onOpenChange,
  agents = [],
  totalRunningAgents,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  agents?: Agent[]
  totalRunningAgents: number
}) {
  const { handleStartAgent, handleStopAgent, isLoading, agentStatus, user } =
    useAgentStatus()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white shadow-lg rounded-lg p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-800">
            Manage Agents
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-600">
            You have reached the limit of {user.agentLimit} running agent
            {user.agentLimit === 1 ? "" : "s"}. Please stop an agent or purchase
            an additional agent to start a new one.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Separator />
          <div className="flex flex-col gap-2 max-h-52 overflow-y-auto -mr-4 pr-4">
            {agents.map((agent) => (
              <AgentManager
                key={agent.id}
                isRunning={agentStatus[agent.id]}
                agent={agent}
                canRunMore={totalRunningAgents < user.agentLimit}
                handleStopAgent={() => handleStopAgent(agent.id)}
                handleStartAgent={() => handleStartAgent(agent.id)}
                isLoading={isLoading === agent.id}
              />
            ))}
          </div>
          <Separator />
        </div>
        <DialogFooter className="mt-4">
          <div className="flex justify-between w-full">
            <Button
              variant="outline"
              className="text-gray-700 border-gray-300"
              size="sm"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              asChild
              className="bg-blue-600 text-white"
              size="sm"
            >
              <Link href="/dashboard/settings?activePage=subscription">
                Purchase additional agent
              </Link>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AgentManager({
  agent,
  handleStopAgent,
  handleStartAgent,
  isLoading,
  isRunning,
  canRunMore,
}: {
  agent: Agent
  handleStopAgent: () => void
  handleStartAgent: () => void
  isLoading: boolean
  isRunning: boolean
  canRunMore: boolean
}) {
  return (
    <div
      key={agent.id}
      className="flex justify-between items-center border border-gray-200 rounded-md p-3 bg-white hover:shadow-sm transition-shadow"
    >
      <div className="text-gray-800 font-medium">{agent.name}</div>
      <div>
        {isRunning && (
          <Button
            variant="destructive-outline"
            size="sm"
            className="gap-2"
            loading={isLoading}
            onClick={handleStopAgent}
          >
            Stop
            <StopIcon className="w-4 h-4" />
          </Button>
        )}
        {!isRunning && canRunMore && (
          <Button
            variant="outline-primary"
            size="sm"
            loading={isLoading}
            onClick={handleStartAgent}
          >
            Start
            <PlayIcon className="w-4 h-4" />
          </Button>
        )}
        {!isRunning && !canRunMore && (
          <Button variant="outline-primary" size="sm" disabled>
            Start <PlayIcon className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  )
}
