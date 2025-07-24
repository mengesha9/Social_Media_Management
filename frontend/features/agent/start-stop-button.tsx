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
import { trackAgentStarted, trackAgentStopped } from "@/lib/posthog-events"
import { trackTrialBehavior } from "@/lib/posthog-product-events"

export default function StartStopButton({
  agent,
  size = "default",
  className,
}: {
  agent: AgentInfo<{ withCredentials: true }>
  size?: "sm" | "default" | "lg"
  className?: string
}) {
  const { handleStartAgent, handleStopAgent, agentStatus } = useAgentStatus()
  const router = useRouter()

  const status = agentStatus?.find((a) => a.id === agent.id)?.status || "stopped"

  if (
    !agent.credentials ||
    (agent.credentials?.data?.client === "twitter" &&
      agent.credentials?.data?.username?.trim() === "") ||
    (agent.credentials?.data?.client === "linkedin" &&
      agent.credentials?.data?.expiresAt < new Date())
  ) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={className}>
            <Button className="w-full" disabled size={size}>
              <PlayIcon className="h-4 w-4" />
              Start
            </Button>
          </div>
        </TooltipTrigger>
        <TooltipContent variant="outline" className="max-w-xs">
          <div className="space-y-1 text-center">
            {agent.isDraft ? (
              <p className="text-muted-foreground">
                Agent is in draft mode. Please complete onboarding to use this agent.
              </p>
            ) : agent.client === "twitter" ? (
              <>
                <p className="text-muted-foreground">
                  To start your agent, connect your X account.
                </p>
                <p className="text-muted-foreground">
                  <Link
                    href="/dashboard/settings/platforms"
                    className="hover:text-foreground underline"
                  >
                    Go to platform settings
                  </Link>
                </p>
              </>
            ) : agent.client === "linkedin" ? (
              <>
                <p className="text-muted-foreground">
                  To start your agent, connect your LinkedIn account.
                </p>
                <p className="text-muted-foreground">
                  <Link
                    href="/dashboard/settings/platforms"
                    className="hover:text-foreground underline"
                  >
                    Go to platform settings
                  </Link>
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">Your account has expired or is not connected.</p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    )
  }

  const handleStart = async () => {
    const eligibility = await checkAgentStartEligibility(agent.id)

    if (!eligibility.eligible) {
      if (eligibility.needsCheckout) {
        if (eligibility.checkoutType === "additional-agent") {
          // Pro user needs to buy additional agent slot
          trackTrialBehavior('upgrade_prompt_shown', {
            agent_id: agent.id,
            agent_name: agent.name,
            checkout_type: 'additional-agent',
            reason: 'agent_limit'
          })
          router.push("/dashboard/agents/checkout/additional")
        } else {
          // Free user or expired trial
          trackTrialBehavior('trial_limit_reached', {
            agent_id: agent.id,
            agent_name: agent.name,
            checkout_type: 'trial'
          })
          router.push("/dashboard/agents/checkout")
        }
      } else {
        // Standard user with running agent - show alert
        toast({
          title: "Cannot start agent",
          description: eligibility.error,
          variant: "destructive",
        })
      }
      return
    }

    trackAgentStarted(agent.id, agent.name)
    handleStartAgent(agent.id)
  }

  const handleStop = () => {
    trackAgentStopped(agent.id, agent.name, 'user_stopped')
    handleStopAgent(agent.id)
  }

  return (
    <Button
      onClick={() =>
        status === "starting"
          ? undefined
          : status === "running"
            ? handleStop()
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
