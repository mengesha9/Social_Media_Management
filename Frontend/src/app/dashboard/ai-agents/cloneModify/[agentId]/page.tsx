import AgentBuildForm from "@/components/agents/newBuild/agent-build-form"
import Logo from "@/components/interface/logo/logo"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import AgentNavigation from "@/components/navigation/agent-navigation"
import { AgentBuildProvider } from "@/context/agent-build-provider"
import { Model } from "@/lib/types/agent"
import { getFullUserAgentData } from "@/lib/database/user/getFullUserAgentData"

export default async function CloneModifyPage({
  params,
  searchParams,
}: {
  params: { agentId: string }
  searchParams: { platform?: string }
}) {
  const agentId = params.agentId
  const agent = await getFullUserAgentData(agentId)
  
  if (!agent) {
    return <div>Agent not found</div>
  }

  const agentDefaultValues = {
    linkedInURL: agent.backgroundData.linkedIn || "",
    websiteURL: agent.backgroundData.website || "",
    name: `${agent.name} (Clone)`,
    bio: agent.character.bio,
    system: agent.character.systemPrompt,
    lore: agent.character.lore,
    postExamples: agent.character.postExamples,
    adjectives: agent.character.adjectives,
    knowledge: agent.character.knowledge,
    topics: agent.character.topics,
    style: agent.character.generalStyle,
    template: false,
    terms: true,
    model: agent.modelProvider as Model,
    suggestedReplies: agent.agentBehaviorLimits.requiresPostAndReplyApproval,
    postRange: {
      min: agent.agentBehaviorLimits.twitter?.minPostsPerDay || 20,
      max: agent.agentBehaviorLimits.twitter?.maxPostsPerDay || 80,
    },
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
        mode="clone"
        agentDefaultValues={agentDefaultValues}
      >
        <AgentBuildForm platform={searchParams.platform || 'x'} />
      </AgentBuildProvider>
    </PageLayout>
  )
} 