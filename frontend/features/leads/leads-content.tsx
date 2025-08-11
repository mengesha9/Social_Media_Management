"use client"
import React from "react"
import dynamic from "next/dynamic"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"

// Dynamically import to avoid SSR issues with the analytics provider
const LeadsStandalone = dynamic(
  () => import("./leads-standalone"),
  { 
    ssr: false,
    loading: () => (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
        <span className="text-muted-foreground">Loading leads...</span>
      </div>
    )
  }
)

interface LeadsContentProps {
  agentId: string
  agentName: string
  userId: string
  userCharacters?: any[]
  showAgentHeader?: boolean
  searchQuery?: string
}

export default function LeadsContent({ agentId, agentName, userId, userCharacters = [], showAgentHeader = false, searchQuery = "" }: LeadsContentProps) {
  return (
    <div className="rounded-lg border bg-background-elevated overflow-hidden">
      {showAgentHeader && (
        <div className="p-3 sm:p-4 border-b bg-background">
          <h3 className="font-semibold text-sm sm:text-base">{agentName}</h3>
        </div>
      )}
      <LeadsStandalone 
        agentId={agentId} 
        userId={userId}
        userCharacters={userCharacters}
        searchQuery={searchQuery}
      />
    </div>
  )
}