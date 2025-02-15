import SectionLayout from "@/components/layout/section-layout"
import React from "react"
import StandardHeader from "../../header/standard-header"
import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
} from "@heroicons/react/24/outline"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"

const CardTrend = ({
  title,
  value = 0,
  valueType = "count",
  trend = 0,
  isLoading = false,
}: {
  title: string
  value: number
  valueType: "count" | "percentage"
  trend: number
  isLoading?: boolean
}) => {
  const formattedValue = value >= 1000 ? `${Math.round(value / 1000)}k` : value
  const valueDisplay = valueType === "count" ? formattedValue : `${value}%`

  const iconColor = trend > 0 ? "text-green-600" : "text-red-600"
  const trendingIcon = trend > 0 ? ArrowTrendingUpIcon : ArrowTrendingDownIcon
  const trendDisplay = Math.abs(trend)

  let content

  if (isLoading) {
    content = (
      <>
        <Skeleton className="h-7 w-48" />
        <div className="flex flex-row justify-between items-end">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-7 w-20" />
        </div>
      </>
    )
  } else {
    content = (
      <>
        <StandardHeader title={title || "Trend"} size="xs" />
        <div className="flex flex-row justify-between items-end">
          <h3 className="text-3xl font-semibold">{valueDisplay}</h3>
          <div className="border border-gray-200 rounded-lg px-2 py-1 flex flex-row items-center gap-1">
            {React.createElement(trendingIcon, {
              className: cn(`w-3 h-3 ${iconColor} stroke-[2.5] mb-[1px]`),
            })}
            <p className="text-xs font-medium text-gray-800">{trendDisplay}%</p>
          </div>
        </div>
      </>
    )
  }

  return (
    <SectionLayout
      flexDirection="column"
      className="flex-1 border border-gray-200 rounded-lg bg-white"
      paddingTop="sm"
      paddingBottom="sm"
    >
      {content}
    </SectionLayout>
  )
}

export default CardTrend
