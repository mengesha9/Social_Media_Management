import React from "react"

import SectionLayout from "@/components/layout/section-layout"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import { LifebuoyIcon } from "@heroicons/react/24/outline"

const AgentNavigation = () => {
  return (
    <SectionLayout
      horizontalPadding="none"
      flexDirection="row"
      gap="sm"
      className="items-center"
    >
      <SectionLayout
        horizontalPadding="none"
        flexDirection="row"
        gap="sm"
        className="items-center"
      >
        <Link
          href="/dashboard/ai-agents"
          className={cn(
            buttonVariants({ variant: "link" }),
            "px-0 text-sm text-gray-600 font-normal hover:text-gray-900"
          )}
        >
          Terms and conditions
        </Link>
        <div className="h-1 w-1 bg-gray-600 rounded-full" />
        <Link
          href="/dashboard/ai-agents"
          className={cn(
            buttonVariants({ variant: "link" }),
            "px-0 text-sm text-gray-600 font-normal hover:text-gray-900"
          )}
        >
          Privacy policy
        </Link>
      </SectionLayout>
      <Link
        href="/dashboard/ai-agents"
        className={buttonVariants({ variant: "outline" })}
      >
        <LifebuoyIcon className="w-4 h-4" />
        <span>Help</span>
      </Link>
    </SectionLayout>
  )
}

export default AgentNavigation
