import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { Separator } from "@/components/ui/separator"
import React from "react"

export default function loading() {
  return (
    <div className="flex flex-grow flex-col gap-3">
      <div className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col">
          <h2 className="text-2xl font-medium">Security settings</h2>
          <p className="text-muted-foreground text-sm">
            Enter your current password, then choose a new one.
          </p>
        </div>
        <Separator />
        <div className="flex w-full items-center justify-center py-24">
          <AnimatedLogoOutline className="h-24 w-24" />
        </div>
      </div>
    </div>
  )
}
