import { redirect } from "next/navigation"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import ToneSettingsClient from "@/features/settings/tone/tone-settings-client"

type Params = { params: Promise<{ agent_id: string }> }

export default async function ToneSettingsPage({ params }: Params) {
  const { agent_id: agentId } = await params
  const { data: user, error } = await getUserInfo({ withAgents: true })

  if (error || !user) {
    redirect("/login")
  }

  const agent = user.agents.find((a: { id: string; name: string }) => a.id === agentId)
  if (!agent) {
    redirect("/dashboard")
  }

  return <ToneSettingsClient agentId={agentId} agentName={agent.name} />
}


