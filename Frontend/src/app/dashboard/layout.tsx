import React from "react"
import DashboardLayout from "@/components/layout/dashboard-layout"
import { TooltipProvider } from "@/components/ui/tooltip"

const AgentsLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <DashboardLayout>
      <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
    </DashboardLayout>
  )
}

export default AgentsLayout
