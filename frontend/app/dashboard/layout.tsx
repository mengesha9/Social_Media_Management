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
  // TEMPORARY: Handle getUserInfo failure gracefully for QA/testing
  // TODO: Remove this after database schema is fixed
  let user
  try {
    const result = await getUserInfo({ withMetadata: true, withAgencyRole: true })
    user = result.data
  } catch (error) {
    console.warn("getUserInfo failed in dashboard layout, continuing without user data", error)
    // Continue without user data for QA/testing
    user = null
  }

  return (
    <>
      {user && <TimezoneCache timezone={user?.metadata?.timezone} />}
      {user ? (
        <AgentStatusProvider userInfo={user}>
          <TimeTrackingProvider>
            <div className="max-md:pb-8">{children}</div>
          </TimeTrackingProvider>
        </AgentStatusProvider>
      ) : (
        <div className="max-md:pb-8">{children}</div>
      )}
    </>
  )
}
