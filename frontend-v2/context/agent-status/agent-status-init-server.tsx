import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { AgentStatusProvider } from "./agent-status-provider"

export default async function AgentStatusInitServer({
  children,
}: {
  children: React.ReactNode
}) {
  // we want this to be faster, and only need user id so we use supabase
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    redirect("/accounts/sign-in")
  }

  return (
    <AgentStatusProvider userId={data.user.id}>{children}</AgentStatusProvider>
  )
}
