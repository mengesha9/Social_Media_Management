import React from "react"

import SectionLayout from "@/components/layout/section-layout"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import { DocumentTextIcon } from "@heroicons/react/24/outline"
import { ExternalLink } from "lucide-react"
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
          href="/terms"
          target="_blank"
          className={cn(
            buttonVariants({ variant: "link" }),
            "px-0 text-sm text-gray-600 font-normal hover:text-gray-900"
          )}
        >
          Terms and conditions
        </Link>
        <div className="h-1 w-1 bg-gray-600 rounded-full" />
        <Link
          href="/privacy"
          target="_blank"
          className={cn(
            buttonVariants({ variant: "link" }),
            "px-0 text-sm text-gray-600 font-normal hover:text-gray-900"
          )}
        >
          Privacy policy
        </Link>
      </SectionLayout>
      <Link
        href="/docs/"
        className={cn(
          buttonVariants({ variant: "outline" }),
          "gap-2 items-center"
        )}
        target="_blank"
        rel="noopener noreferrer"
      >
        <DocumentTextIcon className="w-4 h-4" />
        <span>Docs</span>
        <ExternalLink className="w-4 h-4 text-gray-500" />
      </Link>
    </SectionLayout>
  )
}

export default AgentNavigation
