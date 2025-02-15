import { Progress } from "@/components/ui/progress"
import { useAgentBuildForm } from "@/context/agent-build-provider"

export default function AgentBuildProgress() {
  const { progress } = useAgentBuildForm()

  return (
    <div className="flex flex-row items-center gap-3 justify-between">
      <Progress value={progress} />
      <div className="text-xs text-gray-600">
        {Math.round((progress / 100) * 100)}%
      </div>
    </div>
  )
}
