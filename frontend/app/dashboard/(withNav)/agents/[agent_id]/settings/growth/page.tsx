import { redirect } from "next/navigation"



type Params = { params: Promise<{ agent_id: string }> }

export default async function Page({ params }: Params) {
  const agentId = (await params).agent_id

  // Redirect to the analytics page with the growth tab
  redirect(`/dashboard/agents/${agentId}/analytics?tab=growth`)

}