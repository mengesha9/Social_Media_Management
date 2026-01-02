import { TimezoneCache } from "@/components/timezone-cache"
import { AgentStatusProvider } from "@/context/agent-status/agent-status-provider"
import { TimeTrackingProvider } from "@/context/time-tracking/time-tracking-provider"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import type { Metadata } from "next"
import React from "react"

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
}

export default async function layout({ children }: { children: React.ReactNode }) {
  const { data: user } = await getUserInfo({ withMetadata: true, withAgencyRole: true })

  if (!user) {
    return <div>Error loading user info</div>
  }

  return (
    <>
      <TimezoneCache timezone={user?.metadata?.timezone} />
      <AgentStatusProvider userInfo={user}>
        <TimeTrackingProvider>
          <div className="max-md:pb-8">{children}</div>
        </TimeTrackingProvider>
      </AgentStatusProvider>
    </>
  )
}
