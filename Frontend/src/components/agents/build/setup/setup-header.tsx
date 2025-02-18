import StandardBadge from "@/components/interface/badge/standard-badge"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import Link from "next/link"
import React from "react"

const SetupHeader = ({ title, step }: { title: string; step: number }) => {
  return (
    <SectionLayout flexDirection="column" gap="none" horizontalPadding="none">
      <SectionLayout
        flexDirection="row"
        gap="sm"
        horizontalPadding="none"
        className="justify-between items-center"
      >
        <StandardBadge>Step {step} of 2</StandardBadge>
        <Link
          href="/dashboard/ai-agents"
          className={cn(
            buttonVariants({ variant: "link" }),
            "text-xs text-gray-700 px-1"
          )}
        >
          <span>Cancel</span>
        </Link>
      </SectionLayout>
      <StandardHeader title={title} />
    </SectionLayout>
  )
}

export default SetupHeader
