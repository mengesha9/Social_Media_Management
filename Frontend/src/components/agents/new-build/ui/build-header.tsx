import StandardHeader from "@/components/interface/header/standard-header"
import { StepNumber } from "@/hooks/agents/enums"

export default function BuildHeader({ step }: { step: number }) {
  if (
    step === StepNumber.GENERATING_CHARACTER ||
    step === StepNumber.GENERATING_POSTS ||
    step === StepNumber.BUILD
  )
    return null

  return (
    <div>
      <StandardHeader
        title="Build your AI agent"
        subtitle="Create your AI agent in easy steps"
        size="md"
      />
    </div>
  )
}
