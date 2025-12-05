"use client"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import dynamic from "next/dynamic"

// Dynamically import to avoid SSR issues with the analytics provider
const LeadsStandalone = dynamic(() => import("./leads-standalone"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
      <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
      <span className="text-muted-foreground">Loading leads...</span>
    </div>
  ),
})

interface LeadsContentProps {
  agentId: string
  agentName: string
  userId: string
  userCharacters?: any[]
  showAgentHeader?: boolean
  searchQuery?: string
}

export default function LeadsContent({
  agentId,
  agentName,
  userId,
  userCharacters = [],
  showAgentHeader = false,
  searchQuery = "",
}: LeadsContentProps) {
  return (
    <div className="bg-background-elevated overflow-hidden rounded-lg border">
      {showAgentHeader && (
        <div className="bg-background border-b p-3 sm:p-4">
          <h3 className="text-sm font-semibold sm:text-base">{agentName}</h3>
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
