import EmailAlert from "@/features/accounts/email-verify-alert/email-alert"
import OverviewAgentList from "@/features/overview/overview-agent-list"
import OverviewDataView from "@/features/overview/overview-data-view"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { UserInfo } from "@/types/user"
import React, { Suspense } from "react"
import OverviewPageSkeleton from "@/features/overview/overview-skeleton"
import PageHeader from "@/components/interface/page-header"
import { SlackConnectButton } from "@/features/slack-connect/SlackConnectButton"

export const dynamic = 'force-dynamic'

// Main overview content component
async function OverviewContent() {
  const { data, error } = await getUserInfo({ withAgents: true, withCredentials: true })
  
  const stepperSteps = [
    {
      id: 1,
      title: "Choose shop system",
      description: "What is the system of your store",
      completed: true,
      route: "/setup/shop-system"
    },
    {
      id: 2,
      title: "Provide industry",
      description: "What is your industry of store",
      completed: true,
      route: "/setup/industry"
    },
    {
      id: 3,
      title: "Provide domain",
      description: "Provide your primary domain",
      completed: true,
      route: "/setup/domain"
    },
    {
      id: 4,
      title: "Connect Google Accounts",
      description: "Google Ads, Google Analytics, Google Tag Manager, and Google Search Analytics",
      completed: false,
      current: true,
      route: "/setup/google-accounts"
    },
  ]
  
  if (error || !data) {
    return (
      <div className="flex flex-col">
        <PageHeader>Welcome</PageHeader>
        <p className="text-muted-foreground text-sm -mt-3 mb-4">Monitor your agents and track their performance</p>
        <div className="flex gap-3">
          <div className="flex flex-grow flex-col gap-3">
            <div className="bg-card rounded-lg border p-4">
              <p className="text-muted-foreground">Unable to load data. Please reload the page or contact support if the problem persists.</p>
            </div>
          </div>
        </div>
      </div>
    )
  }
  
  return (
    <div className="flex flex-col">
      <PageHeader>Welcome, {data.fullName.split(" ")[0]}</PageHeader>
      <p className="text-muted-foreground text-sm -mt-3 mb-4">Monitor your agents and track their performance</p>
      
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          {!data.emailVerified && <EmailAlert user={data} />}
          
          {data.plan === "pro" && (
            <div className="bg-card rounded-lg border p-4">
              <h3 className="font-medium mb-2">Connect with our team</h3>
              <p className="text-muted-foreground text-sm mb-3">
                Join our Slack workspace to get direct support and connect with other Squib users.
              </p>
              <SlackConnectButton />
            </div>
          )}
          
          <OverviewDataView user={data as UserInfo<{ withAgents: true; withCredentials: true }>} />
          <OverviewAgentList user={data as UserInfo<{ withAgents: true; withCredentials: true }>} />
        </div>
      </div>
    </div>
  )
}

export default function page() {
  return (
    <Suspense fallback={<OverviewPageSkeleton />}>
      <OverviewContent />
    </Suspense>
  )
}
