import DialogStopAgent from "@/components/settings/pages/subscription/dialog/dialog-stop-agent"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog"
import {
  AlertDialogContent,
  AlertDialogTrigger,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status-provider"
import { useToast } from "@/hooks"
import { Agent } from "@/lib/types/dbFetches"
import {
  ArrowRightIcon,
  InformationCircleIcon,
  StopIcon,
} from "@heroicons/react/24/outline"
import Link from "next/link"
import { useState } from "react"

const AgentActions = ({ agent }: { agent: Agent }) => {
  const { agentStatus, handleStartAgent, handleStopAgent, isLoading, user } =
    useAgentStatus()
  const [isOpen, setIsOpen] = useState(false)
  const { toast } = useToast()

  const totalRunningAgents = Object.values(agentStatus).filter(
    (status) => status
  ).length

  const now = new Date()
  const sunday = new Date(now)
  sunday.setDate(now.getDate() - now.getDay()) // Get last Sunday
  sunday.setHours(0, 0, 0, 0)
  const nextSunday = new Date(sunday)
  nextSunday.setDate(sunday.getDate() + 7)

  const weeklyUsageMinutes = user.agentRuntimeSessions
    .filter((session) => {
      return (
        session.endTime.getTime() >= sunday.getTime() &&
        session.endTime.getTime() < nextSunday.getTime()
      )
    })
    .reduce((acc, session) => acc + session.loggedMinutes, 0)

  const currentHour = new Date().getHours()
  const isWithinHourlyWindow = currentHour >= 9 && currentHour < 17

  const handleStop = (agentId: string) => {
    handleStopAgent(agentId)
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
        agents={user.agents}
        totalRunningAgents={totalRunningAgents}
      />
      {user.plan === "free" ? (
        <>
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button disabled className="w-full">
                  Start agent
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>Free users can not start agents.</TooltipContent>
          </Tooltip>
          <p className="text-sm text-muted-foreground flex justify-center gap-2">
            <InformationCircleIcon className="w-6 h-6 flex-shrink-0" />
            <span>
              Free users can not start agents. Please{" "}
              <Link
                href="/dashboard/settings?activePage=subscription"
                className="text-purple-600 font-semibold hover:underline cursor-pointer"
              >
                upgrade your plan
              </Link>{" "}
              to start agents.
            </span>
          </p>
        </>
      ) : (
        <>
          {user.plan === "hourly" && !isWithinHourlyWindow ? (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Button disabled className="w-full">
                      Start agent
                    </Button>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  Basic plan users can only start agents between 9am and 5pm.
                </TooltipContent>
              </Tooltip>
              <p className="text-sm text-muted-foreground flex justify-center gap-2">
                <InformationCircleIcon className="w-6 h-6 flex-shrink-0" />
                <span>
                  Basic plan users can only start agents between 9am and 5pm.
                  Please{" "}
                  <Link
                    href="/dashboard/settings?activePage=subscription"
                    className="text-purple-600 font-semibold hover:underline cursor-pointer"
                  >
                    upgrade your plan
                  </Link>{" "}
                  to start agents.
                </span>
              </p>
            </>
          ) : (
            <>
              {user.plan === "hourly" && weeklyUsageMinutes >= 40 * 60 ? (
                <>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>
                        <Button disabled className="w-full">
                          Start agent
                        </Button>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      Basic plan users can only run agents for up to 40 hours
                      per week.
                    </TooltipContent>
                  </Tooltip>
                  <p className="text-sm text-muted-foreground flex justify-center gap-2">
                    <InformationCircleIcon className="w-6 h-6 flex-shrink-0" />
                    <span>
                      Basic plan users can only run agents for up to 40 hours
                      per week. Please{" "}
                      <Link
                        href="/dashboard/settings?activePage=subscription"
                        className="text-purple-600 font-semibold hover:underline cursor-pointer"
                      >
                        upgrade your plan
                      </Link>{" "}
                      to start agents.
                    </span>
                  </p>
                </>
              ) : agentStatus[agent.id] ? (
                <Button
                  loading={isLoading === agent.id}
                  onClick={() => handleStopAgent(agent.id)}
                >
                  Stop agent
                  <StopIcon className="w-4 h-4" />
                </Button>
              ) : totalRunningAgents >= user.agentLimit ? (
                <Button onClick={() => setIsOpen(true)}>Start agent</Button>
              ) : (
                <Button
                  loading={isLoading === agent.id}
                  onClick={() => handleStartAgent(agent.id)}
                >
                  Start agent
                </Button>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

export default AgentActions
