import React from "react"

import { cn } from "@/lib/utils"

import SectionLayout from "@/components/layout/section-layout"
import Logo from "@/components/interface/logo/logo"
import { Button } from "@/components/ui/button"
import StandardHeader from "@/components/interface/header/standard-header"

const PlanUpgrade = ({ className }: { className?: string }) => {
  return (
    <SectionLayout
      flexDirection="column"
      horizontalPadding="none"
      paddingTop="md"
      paddingBottom="md"
      className={cn(
        "justify-center items-center border border-gray-200 bg-gradient-to-tr from-[#FFFFFF] via-[#FFE9CE] to-[#9E7BFF] rounded-lg backdrop-blur-md",
        className
      )}
    >
      <Logo type="general" size="xs" />
      <StandardHeader
        title="Enjoy premium benefits"
        subtitle="Access more pre-vetted candidates and hire 10x faster with the help of our AI-driven matching process."
        size="xs"
        className="text-center px-4"
      />
      <Button size="sm">Upgrade plan</Button>
    </SectionLayout>
  )
}

export default PlanUpgrade
