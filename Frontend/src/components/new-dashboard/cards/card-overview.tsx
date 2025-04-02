import { cn } from "@/lib/utils"
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react"

export default function CardOverview({
  title,
  number = 0,
  numberType = "amount",
  changeRate = 0,
  changeRateStatus = "positive",
  variant = "default",
}: {
  title: string
  number?: number
  numberType?: "amount" | "percentage"
  changeRate?: number
  changeRateStatus?: "positive" | "negative"
  variant?: "default" | "large"
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-md p-4 flex flex-col gap-2">
      <div className="flex flex-col gap-3">
        <h3 className="text-md text-gray-700">{title}</h3>
        <div
          className={cn(
            "flex",
            variant === "large" ? "flex-col gap-2" : "justify-between items-end"
          )}
        >
          <CardOverviewNumber number={number} numberType={numberType} />
          <CardOverviewRate
            changeRate={changeRate}
            changeRateStatus={changeRateStatus}
            variant={variant}
          />
        </div>
      </div>
    </div>
  )
}

export function CardOverviewNumber({
  number = 0,
  numberType = "amount",
}: {
  number?: number
  numberType?: "amount" | "percentage"
}) {
  return (
    <h2 className="text-3xl font-medium">
      {number}
      {numberType === "percentage" && "%"}
    </h2>
  )
}

export function CardOverviewRate({
  changeRate = 0,
  changeRateStatus = "positive",
  variant = "default",
}: {
  changeRate?: number
  changeRateStatus?: "positive" | "negative"
  variant?: "default" | "large"
}) {
  const rateClasses = {
    default: "flex items-center gap-1 border border-gray-200 rounded-md px-2 py-[2px] shadow-sm",
    large: "flex items-center gap-1",
  }

  return (
    <div className={cn(rateClasses[variant])}>
      {changeRateStatus === "positive" ? (
        <ArrowUpIcon className="w-4 h-4 text-green-700" />
      ) : (
        <ArrowDownIcon className="w-4 h-4 text-red-700" />
      )}
      <p
        className={cn(
          "text-sm",
          changeRateStatus === "positive" ? "text-green-700" : "text-red-700"
        )}
      >
        {changeRate}%{" "}
        {variant === "large" && (
          <span className="text-gray-700">vs last month</span>
        )}
      </p>
    </div>
  )
}
