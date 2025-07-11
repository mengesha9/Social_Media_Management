import { Button } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { StopIcon } from "@heroicons/react/24/outline"
import { PlayIcon } from "lucide-react"

export default function StartStopButton({
  agentId,
  className,
}: {
  agentId: string
  className?: string
}) {
  const { handleStartAgent, handleStopAgent, agentStatus } = useAgentStatus()

  const status = agentStatus?.find((agent) => agent.id === agentId)?.status || "starting"

  return (
    <Button
      onClick={() =>
        status === "starting"
          ? undefined
          : status === "running"
            ? handleStopAgent(agentId)
            : handleStartAgent(agentId)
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
