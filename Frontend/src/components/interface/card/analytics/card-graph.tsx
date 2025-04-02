import SectionLayout from "@/components/layout/section-layout"
import React from "react"
import StandardHeader from "../../header/standard-header"
import { ArrowUpIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

const CardGraph = ({
  title,
  value = 0,
  trend = 0,
  isLoading = false,
}: {
  title: string
  value: number
  trend: number
  isLoading?: boolean
}) => {
  let content
  let footerContent

  if (isLoading) {
    content = (
      <>
        <Skeleton className="h-7 w-1/4 mx-4" />
        <div className="flex flex-col gap-3 px-4">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-5 w-40" />
        </div>
      </>
    )
    footerContent = (
      <div className="flex items-center h-9">
        <Skeleton className="h-5 w-24" />
      </div>
    )
  } else {
    content = (
      <>
        <StandardHeader
          title={title || "Graph Display"}
          size="sm"
          horizontalPadding="sm"
        />
        <div className="flex flex-col gap-3 px-4">
          <h3 className="text-3xl font-semibold">{value}</h3>
          <div className="flex flex-row items-center gap-1">
            <ArrowUpIcon className="w-3 h-3 text-green-600 stroke-[2.5] mb-[1px]" />
            <p className="text-sm text-green-700">
              {trend}% <span className="text-gray-600">vs last month</span>
            </p>
          </div>
        </div>
      </>
    )
    footerContent = (
      <Link
        href="/dashboard/ai-agents"
        className={cn(
          buttonVariants({ variant: "link" }),
          "text-sm text-purple-700 hover:text-purple-800 p-0 font-medium"
        )}
      >
        Go to agents
      </Link>
    )
  }

  return (
    <SectionLayout
      flexDirection="column"
      className="border border-gray-200 rounded-lg bg-white"
      paddingTop="sm"
      paddingBottom="xs"
      horizontalPadding="none"
    >
      {content}
      <div className="flex flex-row justify-end px-4 border-t border-gray-200 pt-2">
        {footerContent}
      </div>
    </SectionLayout>
  )
}

export default CardGraph
