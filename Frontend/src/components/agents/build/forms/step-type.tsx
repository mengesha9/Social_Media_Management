import React from "react"

import { AgentType } from "@/lib/constants/agent-data"

import AlertMessage from "@/components/interface/alert/alert-message"
import Card from "@/components/interface/card/card"
import SetupHeader from "@/components/agents/build/setup/setup-header"
import AgentOption from "@/components/agents/build/setup/agent-option"

interface StepTypeProps {
  step: number
  onSubscription: () => void
  onSelectType: (agentType: string) => void
  agentTypes: AgentType[]
}

const StepType = ({
  step,
  onSubscription,
  onSelectType,
  agentTypes,
}: StepTypeProps) => {
  return (
    <Card type="default" gap="lg" className="shadow-sm">
      <SetupHeader title="Select type of AI agent" step={step + 1} />
      <AlertMessage horizontalPadding="none" />
      {agentTypes.map((agent) => (
        <AgentOption
          key={agent.id}
          status="popular"
          type={agent.type as "x" | "coming-soon"}
          title={agent.title}
          description={agent.description}
          image={agent.image}
          theme="dark"
          buttonText="Continue"
          onClick={() => onSelectType(agent.type)}
          features={agent.features}
        />
      ))}
      <AgentOption
        title="More AI Agents"
        description="We will gradually introduce more AI agents over time."
        onClick={onSubscription}
      />
    </Card>
  )
}

export default StepType
