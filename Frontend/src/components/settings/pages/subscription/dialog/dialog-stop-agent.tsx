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
import { Agent } from "@/lib/types/dbFetches"
import { StopIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import { useState } from "react"

// const runningAgents: Partial<Agent>[] = [
//   {
//     id: "1",
//     name: "Agent 1",
//   },
//   {
//     id: "2",
//     name: "Agent 2",
//   },
//   {
//     id: "3",
//     name: "Agent 3",
//   },
//   {
//     id: "4",
//     name: "Agent 4",
//   },
// ]

export default function DialogStopAgent({
  open,
  onOpenChange,
  onStop = () => {},
  agents = [],
  totalRunningAgents = 0,
  isLoading = "",
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onStop?: (agentId: string, status: boolean) => void
  agents?: Partial<Agent>[]
  totalRunningAgents?: number
  isLoading?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white shadow-lg rounded-lg p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-800">
            Manage Agents
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-600">
            You have reached the limit of {totalRunningAgents} running agents.
            Please stop an agent or purchase an additional agent to start a new
            one.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Separator />
          <div className="flex flex-col gap-2 max-h-52 overflow-y-auto -mr-4 pr-4">
            {agents.map((agent) => (
              <AgentManager
                key={agent.id}
                agent={agent}
                onStop={onStop}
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
  onStop,
  isLoading,
}: {
  agent: Partial<Agent>
  onStop: (agentId: string, status: boolean) => void
  isLoading?: boolean
}) {
  const [isStopping, setIsStopping] = useState(false && isLoading)

  const handleStop = () => {
    setIsStopping(true)
    onStop(agent.id ?? "", false)
    setIsStopping(false)
  }

  return (
    <div
      key={agent.id}
      className="flex justify-between items-center border border-gray-200 rounded-md p-3 bg-white hover:shadow-sm transition-shadow"
    >
      <div className="text-gray-800 font-medium">{agent.name}</div>
      <div>
        {isStopping ? (
          <Button
            variant="destructive-outline"
            size="sm"
            className="gap-2"
            onClick={handleStop}
          >
            Stop
            <StopIcon className="w-4 h-4" />
          </Button>
        ) : (
          <p className="text-gray-500 text-xs">Stopping...</p>
        )}
      </div>
    </div>
  )
}
