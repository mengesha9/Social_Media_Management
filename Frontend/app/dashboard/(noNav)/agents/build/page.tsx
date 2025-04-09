import { AgentBuildProvider } from "@/context/build/agent-build-provider"
import BuildContent from "@/features/build-v2/interface/build-content"
import BuildNavigation from "@/features/build-v2/navigation/main/build-navigation"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { FullAgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { notFound } from "next/navigation"
import { Suspense } from "react"

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ agentId: string }>
}) {
  const { agentId } = await searchParams
  let agentData: FullAgentInfo | undefined = undefined
  let user: UserInfo
  if (agentId) {
    const { data: userData, error: userError } = await getUserInfo()
    const { data, error } = await getAgentInfo(agentId)

    if (!data || error) {
      notFound()
    }
    if (userError || !userData) {
      notFound()
    }
    agentData = data
    user = userData
  } else {
    const { data: userData, error: userError } = await getUserInfo()
    if (userError || !userData) {
      notFound()
    }
    user = userData
  }

  if (!user.emailVerified) {
    notFound()
  }

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <BuildPage agent={agentData} />
    </Suspense>
  )
}

function BuildPage({ agent }: { agent?: FullAgentInfo }) {
  return (
    <AgentBuildProvider initialAgent={agent}>
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-10 col-start-2 flex flex-col gap-8">
          <BuildNavigation />
          <BuildContent />
        </div>
      </div>
    </AgentBuildProvider>
  )
}
