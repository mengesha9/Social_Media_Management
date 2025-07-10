import { Button } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"

export default function StartStopButton({ agentId }: { agentId: string }) {
  const { handleStartAgent, handleStopAgent, agentStatus } = useAgentStatus()

  return <Button onClick={() => handleStartAgent(agentId)}>Start</Button>
}
