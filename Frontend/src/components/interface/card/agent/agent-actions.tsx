import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status-provider"
import { Agent } from "@/lib/types/dbFetches"
import { ArrowRightIcon, StopIcon } from "@heroicons/react/24/outline"
import { PlayIcon } from "lucide-react"
import Link from "next/link"
import React, { useState } from "react"

const AgentActions = ({
  agent,
  runningAgent,
  canRunAnyAgent,
}: {
  agent: Agent
  runningAgent: Agent | undefined
  canRunAnyAgent: boolean
}) => {
  const { agentStatus, handleStatusChange, isLoading } = useAgentStatus()
  const [buttonText, setButtonText] = useState(
    "Stop {agent_name} and start this one"
  )
  const [isOpen, setIsOpen] = useState(false)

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
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        {agentStatus[agent.id] ? (
          <Button
            loading={isLoading === agent.id}
            onClick={() => handleStatusChange(agent.id, false)}
          >
            Stop agent
            <StopIcon className="w-4 h-4" />
          </Button>
        ) : canRunAnyAgent ? (
          <Button
            loading={isLoading === agent.id}
            onClick={() => handleStatusChange(agent.id, true)}
          >
            Start agent
            <PlayIcon className="w-4 h-4" />
          </Button>
        ) : (
          <AlertDialogTrigger asChild>
            <Button loading={isLoading === agent.id}>
              Start agent
              <PlayIcon className="w-4 h-4" />
            </Button>
          </AlertDialogTrigger>
        )}

        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              You already have an agent running
            </AlertDialogTitle>
            <AlertDialogDescription>
              Running this agent will stop the other agent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex justify-between gap-2 px-4 py-1.5 rounded border border-gray-200">
            Agent information about agent to be stopped{" "}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={
                isLoading === agent.id || isLoading === runningAgent?.id
              }
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={
                isLoading === agent.id || isLoading === runningAgent?.id
              }
              onClick={async (e) => {
                e.preventDefault()
                setButtonText(`Stopping ${runningAgent?.name}...`)
                await handleStatusChange(runningAgent!.id, false)
                setButtonText(`Starting ${agent.name}...`)
                await handleStatusChange(agent.id, true)
                setIsOpen(false)
              }}
            >
              {buttonText}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default AgentActions
