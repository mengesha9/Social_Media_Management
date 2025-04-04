"use client"

import Separator from "@/components/interface/separator/separator"
import { Button, buttonVariants } from "@/components/new-dashboard/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { Agent } from "@/lib/types/dbFetches"
import { stopAgent } from "@/new-src/actions/client/agents"
import { StopIcon } from "@heroicons/react/24/outline"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

export default function DialogStopAgent({
  user,
  open,
  onOpenChange,
  runningAgents = [],
}: {
  user: UserInfo
  open: boolean
  onOpenChange: (open: boolean) => void
  runningAgents?: Agent[]
}) {
  const { toast } = useToast()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState<string | undefined>(undefined)

  const onStop = async ({ agentId }: { agentId: string }) => {
    setIsLoading(agentId)
    const response = await stopAgent(user.id, agentId)
    if (response.success) {
      toast({
        title: "Agent stopped",
        description: "Agent stopped successfully",
      })
      onOpenChange(false)
      router.refresh()
    } else {
      toast({
        title: "Error stopping agent",
        description: response.error || "Please try again later",
        variant: "destructive",
      })
    }
    setIsLoading(undefined)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white shadow-lg rounded-lg p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-800">
            Manage Agents
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-600">
            You have reached the limit of {user.agentLimit || 1} running agent
            {user.agentLimit === 1 ? "" : "s"}. Please stop an agent or purchase
            an additional agent to start a new one.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Separator />
          <div className="flex flex-col gap-2 max-h-52 overflow-y-auto -mr-4 pr-4">
            {runningAgents.map((agent) => (
              <AgentManager
                key={agent.id}
                agent={agent}
                handleStopAgent={() => onStop({ agentId: agent.id })}
                isLoading={isLoading === agent.id}
              />
            ))}
          </div>
          <Separator />
        </div>
        <DialogFooter className="mt-4">
          <div className="flex justify-between w-full">
            <DialogClose asChild>
              <Button variant="outline" size="sm">
                Cancel
              </Button>
            </DialogClose>
            <Link
              href="/dashboard/settings?page=subscription"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Purchase additional agent
            </Link>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AgentManager({
  agent,
  handleStopAgent,
  isLoading,
}: {
  agent: Agent
  handleStopAgent: () => void
  isLoading: boolean
}) {
  return (
    <div
      key={agent.id}
      className="flex justify-between items-center border border-gray-200 rounded-md p-3 bg-white hover:shadow-sm transition-shadow"
    >
      <div className="text-gray-800 font-medium">{agent.name}</div>
      <div>
        <Button
          variant="destructive-outline"
          size="sm"
          className="gap-2"
          onClick={handleStopAgent}
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Stopping...
            </>
          ) : (
            <>
              Stop
              <StopIcon className="w-4 h-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
