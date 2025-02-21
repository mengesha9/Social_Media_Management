"use client"

import { useAgentBuildForm } from "@/context/agent-build-provider"
import AgentBuildNavigation from "./navigation/agent-build-navigation"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import GridSection from "@/components/layout/grid/grid-section"
import GridLayout from "@/components/layout/grid/grid-layout"
import AgentBuildFormRender from "./agent-build-form-render"
import AgentBuildNavigationButtons from "./navigation/agent-build-navigation-buttons"
import StepAuth from "../build/forms/step-auth"

// Map of platform names to their display names
const platformNames: Record<string, string> = {
  twitter: "X",
  x: "X",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  discord: "Discord",
  telegram: "Telegram",
  instagram: "Instagram",
  slack: "Slack",
}

interface AgentBuildFormProps {
  platform?: string
}

const AgentBuildForm = ({ platform = 'x' }: AgentBuildFormProps) => {
  const { mode, buildStep, defaultData, onUpdateAuth, onUpdateBackground, onCancel, onContinue, isLastStep } = useAgentBuildForm()
  const platformName = platformNames[platform] || 'X'

  return (
    <div className="flex flex-col gap-6 mt-12">
      <SectionLayout
        flexDirection="column"
        horizontalPadding="none"
        className="h-full"
      >
        <StandardHeader
          title={`${mode === "build" ? "Build" : mode === "clone" ? "Clone" : "Modify"} your AI agent`}
          subtitle={`${
            mode === "build" 
              ? `Create your ${platformName} agent in easy steps` 
              : mode === "clone"
                ? `Clone your agent as a ${platformName} agent`
                : `Easily update your ${platformName} agent to keep it current`
          }`}
          size="md"
        />
        <GridLayout fullScreen columns={4} gap="md">
          <GridSection columns={1}>
            <AgentBuildNavigation />
          </GridSection>
          <GridSection columns={3}>
            {buildStep === 1 && (
              <StepAuth
                defaultData={defaultData}
                onUpdateAuth={onUpdateAuth}
                onUpdateBackground={onUpdateBackground}
                onCancel={onCancel}
                onContinue={onContinue}
                mode={mode}
                isLastStep={isLastStep}
                platform={platform}
              />
            )}
            <AgentBuildFormRender />

            <AgentBuildNavigationButtons />
          </GridSection>
        </GridLayout>
      </SectionLayout>
    </div>
  )
}

export default AgentBuildForm
