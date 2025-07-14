import { Button } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { StopIcon } from "@heroicons/react/24/outline"
import { PlayIcon } from "lucide-react"
import { checkAgentStartEligibility } from "@/mutations/agent/checkAgentStartEligibility"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"

export default function StartStopButton({
  agentId,
  className,
}: {
  agentId: string
  className?: string
}) {
  const { handleStartAgent, handleStopAgent, agentStatus } = useAgentStatus()
  const router = useRouter()

  const status = agentStatus?.find((agent) => agent.id === agentId)?.status || "starting"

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

    handleStartAgent(agentId)
  }

  return (
    <Button
      onClick={() =>
        status === "starting"
          ? undefined
          : status === "running"
            ? handleStopAgent(agentId)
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
