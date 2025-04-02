"use client"

import React, { useEffect } from "react"
import { usePathname } from "next/navigation"
import Image from "next/image"

import AgentsNavigation from "@/components/navigation/agents-navigation"

import { LOCAL } from "@/lib/constants/agent-data"
import getPublicUrl from "@/lib/getPublicUrl"

const DashboardLayout = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname()

  const isAgentsPage =
    pathname.includes("/dashboard/ai-agents/newBuild") ||
    pathname.includes("/dashboard/ai-agents/build") ||
    pathname.includes("/dashboard/ai-agents/cloneModify") ||
    pathname.includes("/dashboard/ai-agents/newModify") ||
    pathname.includes("/dashboard/ai-agents/new-build")

  useEffect(() => {
    if (!isAgentsPage) {
      localStorage.removeItem(LOCAL.AGENT_STATE)
      localStorage.removeItem(LOCAL.AGENT_SETUP)
    }
  }, [pathname, isAgentsPage])

  if (isAgentsPage) {
    return (
      <div className="relative flex flex-row min-h-screen w-full p-4">
        <div className="flex-1 max-w-screen-xl mx-auto z-10">{children}</div>
        <div className="absolute inset-0 w-full h-full -z-10 opacity-60">
          <Image
            src={`${getPublicUrl()}/branding/internal/backgrounds/dot-grid.png`}
            alt="Background pattern"
            className="object-cover"
            fill={true}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-row min-h-screen w-full">
      <AgentsNavigation />
      <div className="flex-1 lg:ml-[300px]">{children}</div>
    </div>
  )
}

export default DashboardLayout
