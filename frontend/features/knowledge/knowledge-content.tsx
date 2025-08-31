"use client"
import React from "react"
import dynamic from "next/dynamic"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"

// Dynamically import to avoid SSR issues with the analytics provider
const KnowledgeStandalone = dynamic(
  () => import("./knowledge-standalone"),
  { 
    ssr: false,
    loading: () => (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
        <span className="text-muted-foreground">Loading knowledge base...</span>
      </div>
    )
  }
)

interface KnowledgeContentProps {
  agentId: string
  agentName: string
  userId: string
  userPlan?: "free" | "trial" | "standard" | "pro"
  userCharacters?: any[]
}

export default function KnowledgeContent({ agentId, agentName, userId, userPlan = "free", userCharacters = [] }: KnowledgeContentProps) {
  return (
    <div className="rounded-lg border bg-background-elevated">
      <KnowledgeStandalone 
        agentId={agentId} 
        userId={userId}
        userPlan={userPlan}
        userCharacters={userCharacters}
      />
    </div>
  )
}