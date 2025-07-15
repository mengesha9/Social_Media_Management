import { Button } from "@/components/ui/button"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { AgentInfo } from "@/types/agent"
import { StopIcon } from "@heroicons/react/24/outline"
import { PlayIcon } from "lucide-react"
import Link from "next/link"
import { checkAgentStartEligibility } from "@/mutations/agent/checkAgentStartEligibility"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"

export default function StartStopButton({
  agent,
  className,
}: {
  agent: AgentInfo<{ withCredentials: true }>
  className?: string
}) {
  const { handleStartAgent, handleStopAgent, agentStatus } = useAgentStatus()
  const router = useRouter()

  const status = agentStatus?.find((agent) => agent.id === agent.id)?.status || "starting"

  if (
    !agent.credentials ||
    (agent.credentials.data.client === "twitter" &&
      agent.credentials.data.username.trim() === "") ||
    (agent.credentials.data.client === "linkedin" && agent.credentials.data.expiresAt < new Date())
  ) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={className}>
            <Button className="w-full" disabled>
              <PlayIcon className="h-4 w-4" />
              Start
            </Button>
          </div>
        </TooltipTrigger>
        <TooltipContent variant="outline">
          <p className="text-muted-foreground">
            {agent.credentials?.data.client === "twitter"
              ? "Please add a Twitter account to start the agent"
              : "Your linkedin account has expired, please refresh it"}{" "}
            <Link href="/dashboard/settings/platforms" className="hover:text-foreground underline">
              here
            </Link>
          </p>
        </TooltipContent>
      </Tooltip>
    )
  }

  const handleStart = async () => {
    const eligibility = await checkAgentStartEligibility()

    if (!eligibility.eligible) {
      if (eligibility.needsCheckout) {
        router.push("/dashboard/agents/checkout")
      } else {
        toast({
          title: "Cannot start agent",
          description: eligibility.error,
          variant: "destructive",
        })
      }
      return
    }

    handleStartAgent(agent.id)
  }

  return (
    <Button
      onClick={() =>
        status === "starting"
          ? undefined
          : status === "running"
            ? handleStopAgent(agent.id)
            : handleStart()
      }
      className={className}
      loading={status === "starting"}
    >
      {status === "running" ? (
        <>
          <StopIcon className="h-4 w-4" />
          Stop
        </>
      ) : (
        <>
          <PlayIcon className="h-4 w-4" />
          Start
        </>
      )}
    </Button>
  )
}
