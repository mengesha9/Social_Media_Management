import BuildContent from "@/features/build-v2/interface/build-content"
import BuildNavigation from "@/features/build-v2/navigation/main/build-navigation"
import { AgentSchema, CharacterSchema } from "@/features/build-v2/types"
import { getModifyData } from "@/utils/build/getModifyData"
import { Suspense } from "react"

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

  const isModify = !!character && !!agent

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <BuildPage character={character} agent={agent} isModify={isModify} />
    </Suspense>
  )
}

function BuildPage({
  character,
  agent,
  isModify,
}: {
  character: CharacterSchema
  agent: AgentSchema
  isModify: boolean
}) {
  return (
    <div className="grid grid-cols-12 gap-8">
      <div className="col-span-3">
        <BuildNavigation />
      </div>
      <div className="col-span-9">
        <BuildContent
          mode={isModify ? "edit" : "build"}
          character={character}
          agent={agent}
        />
      </div>
    </div>
  )
}
