import AgentBuildForm from "@/components/agents/newBuild/agent-build-form"
import Logo from "@/components/interface/logo/logo"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import AgentNavigation from "@/components/navigation/agent-navigation"
import {
  AgentBuildProvider,
  AgentBuildSchema,
} from "@/context/agent-build-provider"
import { Model } from "@/hooks/use-agent"
import getTemplates from "@/lib/database/templates/getTemplates"
import { Template } from "@/lib/types/template"

export default async function Page({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const templateId = searchParams.templateId as string
  let defaultValues: AgentBuildSchema | null = null
  if (templateId) {
    const template = await getTemplates({
      id: templateId,
    })
    if (!template) {
      return <div>Template not found</div>
    }
    if (Array.isArray(template)) {
      return <div>Template not found</div>
    }

    defaultValues = {
      username: "",
      password: "",
      email: "",
      linkedInURL: "",
      websiteURL: "",
      name: template.name,
      bio: template.character.bio,
      system: template.character.systemPrompt,
      lore: template.character.lore,
      postExamples: template.character.postExamples,

      adjectives: template.character.adjectives,
      knowledge: template.character.knowledge,
      topics: template.character.topics,
      style: template.character.generalStyle,
      template: false,
      terms: false,
      model: Model.CLAUDE_3_SONNET,
      suggestedReplies: false,
      postRange: {
        min: 20,
        max: 80,
      },
    } as AgentBuildSchema
  }
  return (
    <PageLayout>
      <SectionLayout
        flexDirection="row"
        className="justify-between items-center"
        horizontalPadding="none"
      >
        <Logo href="/dashboard/ai-agents" />
        <AgentNavigation />
      </SectionLayout>
      <AgentBuildProvider
        agentDefaultValues={defaultValues || undefined}
        mode="build"
      >
        <AgentBuildForm />
      </AgentBuildProvider>
    </PageLayout>
  )
}
