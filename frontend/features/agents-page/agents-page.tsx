import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import React from "react"
import StandardInput from "@/components/custom/standard-input"
import NoAgentsView from "./no-agents-view"
import { UserInfo } from "@/types/user"
import { AgentInfo } from "@/types/agent"
import { AgentLimitBanner } from "./agent-limit-banner"
import BuildAgentDropdown from "@/features/navigation/right-side-menu/build-agent-dropdown"
import AgentsPageWrapper from "./agents-page-wrapper"
import PageHeader from "@/components/interface/page-header"
import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import { OAuthMigrationProvider } from "@/components/oauth-migration-provider"
import PostCheckoutHandler from "./post-checkout-handler"

export default async function AgentsPage() {
  const { data, error } = await getUserInfo({ withAgents: true, withCredentials: true })
  if (!data || error) {
    notFound()
  }

  return (
    <OAuthMigrationProvider agents={data.agents as AgentInfo<{ withCredentials: true }>[] | undefined}>
      <PostCheckoutHandler />
      <div className="flex flex-col min-w-0">
        <PageHeader>Agents</PageHeader>
        <p className="text-muted-foreground text-sm -mt-3 mb-4">Manage and monitor your AI agents</p>
        <div className="space-y-4 min-w-0">
          <AgentLimitBanner 
            currentCount={data.agents.length} 
            limit={data.agentLimit} 
            plan={data.plan} 
          />
          {data.agents.length === 0 ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <StandardInput
                  placeholder="Search agents"
                  className="w-full sm:w-64"
                  disabled
                />
                <div className="flex-shrink-0">
                  <BuildAgentDropdown />
                </div>
              </div>
              <EmailVerifyAlert />
              <NoAgentsView />
            </>
          ) : (
            <>
              <AgentsPageWrapper 
                user={data as unknown as UserInfo<{ withAgents: true; withCredentials: true }>} 
                searchComponent={<BuildAgentDropdown />}
              />
              <EmailVerifyAlert />
            </>
          )}
        </div>
      </div>
    </OAuthMigrationProvider>
  )
}

