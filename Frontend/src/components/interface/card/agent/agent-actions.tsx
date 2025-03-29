import DialogStopAgent from "@/components/settings/pages/subscription/dialog/dialog-stop-agent"
import { buttonVariants } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status-provider"
import { useToast } from "@/hooks"
import { Agent } from "@/lib/types/dbFetches"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import { useState } from "react"

const AgentActions = ({ agent }: { agent: Agent }) => {
  const { agentStatus, handleStatusChange, isLoading, user } = useAgentStatus()
  const [isOpen, setIsOpen] = useState(false)
  const { toast } = useToast()

  const totalRunningAgents = Object.values(agentStatus).filter(
    (status) => status
  ).length

  const handleStop = (agentId: string, status: boolean) => {
    handleStatusChange(agentId, status)
    setIsOpen(false)
    toast({
      title: "Agent Stopped",
      description:
        "Now that you have stopped the agent, you can start a new one.",
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <Link
          href={`/dashboard/ai-agents/newModify/${agent.id}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <span>Modify</span>
        </Link>
        <Link
          href={`/dashboard/ai-agents/analytics/${agent.id}`}
          className={buttonVariants({ size: "sm", variant: "outline-primary" })}
        >
          <span>Use agent</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Link>
      </div>
      <DialogStopAgent
        open={isOpen}
        onOpenChange={setIsOpen}
        onStop={handleStop}
        agents={user.agents}
        totalRunningAgents={totalRunningAgents}
        isLoading={isLoading ?? undefined}
      />
      {/* <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        {agentStatus[agent.id] ? (
          <Button
            loading={isLoading === agent.id}
            onClick={() => handleStatusChange(agent.id, false)}
          >
            Stop agent
            <StopIcon className="w-4 h-4" />
          </Button>
        ) : totalRunningAgents >= user.agentLimit ? (
          <AlertDialogTrigger asChild>
            <Button>Start agent</Button>
          </AlertDialogTrigger>
        ) : (
          <Button
            loading={isLoading === agent.id}
            onClick={() => handleStatusChange(agent.id, true)}
          >
            Start agent
          </Button>
        )}
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              You can only run {user.agentLimit} agents at a time
            </AlertDialogTitle>
            <AlertDialogDescription>
              You must stop an agent before starting a new one.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {user.agents.map((e) => {
            if (agentStatus[e.id]) {
              return (
                <div
                  className="flex justify-between gap-2 px-4 py-1.5 rounded border border-gray-200"
                  key={e.id}
                >
                  <span>{e.name}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={isLoading === e.id}
                    onClick={() => handleStatusChange(e.id, false)}
                  >
                    Stop agent
                    <StopIcon className="w-4 h-4" />
                  </Button>
                </div>
              )
            }
          })}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading !== null}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                disabled={totalRunningAgents >= user.agentLimit}
                loading={isLoading === agent.id}
                onClick={async () => {
                  await handleStatusChange(agent.id, true)
                  setIsOpen(false)
                }}
              >
                Start agent
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog> */}
    </div>
  )
}

export default AgentActions
