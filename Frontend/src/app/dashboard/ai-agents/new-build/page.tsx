import { z } from "zod"

import { getAgent, getTemplate } from "@/hooks/agents/fetches"

import { buildSchema } from "@/hooks/agents/zod"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import Logo from "@/components/interface/logo/logo"
import AgentNavigation from "@/components/navigation/agent-navigation"
import FormMenu from "@/components/agents/new-build/form/form-menu"
import FormContent from "@/components/agents/new-build/form/form-content"
import BuildHeader from "@/components/agents/new-build/ui/build-header"
import BuildWrapper from "@/components/agents/new-build/ui/build-wrapper"

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ step: string; templateId: string; agentId: string }>
}) {
  const { step, templateId, agentId } = await searchParams
  let defaultValues: z.infer<typeof buildSchema> | undefined
  const mode: "build" | "clone" | "modify" = templateId
    ? "clone"
    : agentId
      ? "modify"
      : "build"

  const fetchTemplateData = async () => {
    const data = await getTemplate(templateId)
    return data
  }

  const fetchAgentData = async () => {
    const data = await getAgent(agentId)
    return data
  }

  if (templateId) {
    const data = await fetchTemplateData()
    defaultValues = data.data
  }

  if (agentId) {
    const data = await fetchAgentData()
    defaultValues = data.data
  }

  return (
    <PageLayout>
      <SectionLayout
        flexDirection="row"
        className="justify-between items-center z-50"
        horizontalPadding="none"
      >
        <Logo href="/dashboard/ai-agents" />
        <AgentNavigation />
      </SectionLayout>
      <SectionLayout
        flexDirection="column"
        horizontalPadding="none"
        className="mt-12"
      >
        <BuildHeader step={parseInt(step)} />
        <BuildWrapper>
          <FormMenu step={parseInt(step)} templateId={templateId} />
          <FormContent
            step={parseInt(step)}
            defaultValues={defaultValues}
            mode={mode as "clone" | "modify" | "build"}
            templateId={templateId || undefined}
            agentId={agentId || undefined}
          />
        </BuildWrapper>
      </SectionLayout>
    </PageLayout>
  )
}
