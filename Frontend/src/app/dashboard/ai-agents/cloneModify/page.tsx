"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { Agent } from "@/lib/types/dbFetches"
import { AgentCloneProvider } from "@/context/agent-clone-provider"
import AgentBuildForm from "@/components/agents/newBuild/agent-build-form"
import { fetchAgent } from "@/lib/actions/agent"
import Logo from "@/components/interface/logo/logo"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import AgentNavigation from "@/components/navigation/agent-navigation"

export default function CloneModifyPage() {
  const { agentId } = useParams()
  const [agent, setAgent] = useState<Agent | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const getAgent = async () => {
      if (!agentId) return
      try {
        const fetchedAgent = await fetchAgent(agentId as string)
        setAgent(fetchedAgent)
      } catch (error) {
        console.error("Error fetching agent:", error)
      } finally {
        setLoading(false)
      }
    }

    getAgent()
  }, [agentId])

  if (loading || !agent) {
    return <div>Loading...</div>
  }

  const agentDefaultValues = {
    isAuthenticated: true, // Since we're cloning, we can set this to true
    name: `${agent.name} (Clone)`,
    bio: agent.character.bio,
    system: agent.character.systemPrompt,
    lore: agent.character.lore,
    postExamples: agent.character.postExamples,
    adjectives: agent.character.adjectives,
    knowledge: agent.character.knowledge,
    topics: agent.character.topics,
    style: agent.character.generalStyle,
    linkedInURL: agent.backgroundData.linkedIn || "",
    websiteURL: agent.backgroundData.website || "",
    template: false,
    terms: true,
    model: agent.modelProvider,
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
      <AgentCloneProvider
        mode="build"
        agentDefaultValues={agentDefaultValues}
        agentId={agentId as string}
      >
        <div className="flex flex-col gap-6">
          <h1 className="text-2xl font-semibold">Clone Agent</h1>
          <AgentBuildForm />
        </div>
      </AgentCloneProvider>
    </PageLayout>
  )
}
