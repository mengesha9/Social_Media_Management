import React from "react"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"

export default function loading() {
  return (
    <div className="flex w-full flex-col items-center justify-center gap-4 py-12">
      <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
      <span className="text-muted-foreground">Loading analytics...</span>
    </div>
  )
}
