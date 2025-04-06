import BuildContent from "@/components/new-dashboard/agents/build/build-content"
import { LayoutSinglePageContent } from "@/components/new-dashboard/layouts/layout-page"
import BuildNavigation from "@/components/new-dashboard/navigation/main/build-navigation"
import { getModifyData } from "@/new-src/actions/build"

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ agentId: string }>
}) {
  const { agentId } = await searchParams

  const response = await getModifyData(agentId)

  if (!response.success || !response.data) {
    return <div>Error: {response.error}</div>
  }

  const { character, agent } = response.data

  console.log("Agent ID: ", agentId)
  console.log("Character: ", character)
  console.log("Agent: ", agent)

  return (
    <LayoutSinglePageContent className="gap-6 pb-12">
      <BuildNavigation />
      <BuildContent mode="edit" character={character} agent={agent} />
    </LayoutSinglePageContent>
  )
}
