import { AllAgentsSkeleton } from "@/components/agents/sections/main/all-agents-skeleton"
import PageLayout from "@/components/layout/page-layout"
import DashboardSidebar from "@/components/ui/sidebar/dashboard-sidebar"
import { AgentStatusProvider } from "@/context/agent-status-provider"
import AgentFeedClient, {
  AgentPageHeader,
} from "@/features/agents/components/agent-feed-client"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import postStripeUser from "@/lib/database/user/postStripeUser"
import { createClient } from "@/lib/utils/supabase/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Suspense } from "react"

const AiAgentsPage = async () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <div className="flex">
        <div className="flex-grow flex flex-col gap-4">
          <Suspense fallback={<AllAgentsSkeleton />}>
            <AgentFetch />
          </Suspense>
        </div>
        <DashboardSidebar />
      </div>
    </PageLayout>
  )
}

const AgentFetch = async () => {
  // Check if the middleware has already verified authentication
  const cookieStore = await cookies()
  const authState = cookieStore.get("squib_auth_state")?.value

  // Try to get user directly from Supabase auth
  const supabase = await createClient()
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  try {
    let user = null

    if (authState === "authenticated" || authUser) {
      user = await getUserInfo(authUser?.id)

      if (!user && authUser?.id) {
        try {
          // Create the user record in the database
          const result = await postStripeUser({
            id: authUser.id,
            email: authUser.email || "",
            full_name: authUser.user_metadata?.full_name,
            stripe_customer_id: authUser.user_metadata?.stripe_customer_id,
          })

          if (result.success) {
            // Try to get the user info again now that we've created the record
            user = await getUserInfo(authUser?.id)
          }
        } catch (error) {
          console.error("Error creating user record:", error)
        }
      }
    } else {
      user = await getUserInfo()

      if (!user) {
        redirect("/accounts/sign-in")
      }
    }

    if (!user) {
      return (
        <div className="flex flex-col items-center justify-center p-8 w-full">
          <h2 className="text-xl font-semibold mb-4">Something went wrong</h2>
          <p className="text-gray-600 mb-6">
            We couldn't retrieve your account information. Please try refreshing
            the page.
          </p>
        </div>
      )
    }

    console.log("Agent Fetch: ", user)

    return (
      <>
        <AgentStatusProvider
          agentIds={user.agents?.map((agent) => agent.id) || []}
          user={user}
        >
          <AgentPageHeader />
          <EmailVerifyAlert />
          <AgentFeedClient agents={user.agents || []} />
        </AgentStatusProvider>
      </>
    )
  } catch (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 w-full">
        <h2 className="text-xl font-semibold mb-4">Something went wrong</h2>
        <p className="text-gray-600 mb-6">
          We encountered an error loading your dashboard. Please try again
          later.
        </p>
      </div>
    )
  }
}

export default AiAgentsPage
