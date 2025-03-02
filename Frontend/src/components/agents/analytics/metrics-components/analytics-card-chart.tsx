"use client"

import {
  Select,
  SelectItem,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { format, isToday } from "date-fns"
import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react"
import { useState } from "react"
import { ResponsiveContainer, Tooltip, Area, AreaChart } from "recharts"

interface Params {
  title: string
  color?: string
  changePercentage?: number
  currentSum?: number
  data?: {
    time: Date
    value: number
  }[]
  selectorValues?: {
    label: string
    value: string
    icon?: React.ReactNode
  }[]
  onSelectorChange?: (value: string) => void
  selectorValue?: string
}

export default function AnalyticsCardChart({
  title,
  color = "#2563eb",
  data,
  changePercentage,
  currentSum,
  selectorValues,
  onSelectorChange,
  selectorValue,
}: Params) {
  const [isHovering, setIsHovering] = useState(false)
  const [currentlyHoveredValue, setCurrentlyHoveredValue] = useState<{
    value: number
    time: Date
  } | null>(null)

  if (!data) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg">
        <h2 className="font-medium px-4 py-2">{title}</h2>

        <div className="bg-background h-32 p-4 rounded-lg border-t border-gray-200">
          Chart coming soon
        </div>
      </div>
    )
  }

  if (data.length < 24) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg">
        <h2 className="font-medium px-4 py-2">{title}</h2>

        <div className="bg-background h-32 p-4 rounded-lg border-t border-gray-200">
          Not enough data to display chart
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg">
      <div className="flex items-center justify-between">
        <h2 className="font-medium px-4 py-2">{title}</h2>
        {selectorValues && (
          <Select onValueChange={onSelectorChange} value={selectorValue}>
            <SelectTrigger className="w-40 mr-0.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {selectorValues.map((value) => (
                <SelectItem key={value.value} value={value.value}>
                  <span className="flex items-center gap-2">
                    {value.icon}
                    {value.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="bg-background relative h-40 rounded-lg border-t border-gray-200">
        <div
          className={`${isHovering ? "opacity-100 delay-100" : "opacity-0 translate-y-1"} transition-all w-full px-4 duration-150 absolute top-3 flex items-center justify-between gap-2`}
        >
          <h3 className="text-3xl font-medium">
            {currentlyHoveredValue?.value}
          </h3>
          <h3 className="text-muted-foreground text-sm">
            {currentlyHoveredValue?.time
              ? isToday(currentlyHoveredValue.time)
                ? format(currentlyHoveredValue.time, "haaa")
                : `${format(currentlyHoveredValue.time, "haaa")}, yesterday`
              : ""}
          </h3>
        </div>
        <div
          className={`${isHovering ? "opacity-0 translate-y-1" : "opacity-100 delay-100"} transition-all duration-150 absolute top-3 w-full px-4 flex items-center gap-2`}
        >
          <h3 className="text-3xl font-medium">{currentSum}</h3>
          <span
            style={{
              color: color,
            }}
            className="text-sm font-medium flex items-center gap-1"
          >
            {changePercentage && changePercentage > 0 ? (
              <ArrowUpRightIcon className="w-4 h-4" />
            ) : (
              <ArrowDownRightIcon className="w-4 h-4" />
            )}
            {changePercentage?.toFixed(1)}%
          </span>
          <span className="text-muted-foreground text-sm">vs yesterday</span>
        </div>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            margin={{ top: 50, right: 40, bottom: 15, left: 0 }}
            data={data}
            onMouseMove={(e) => {
              if (e.activePayload) {
                setIsHovering(true)
                setCurrentlyHoveredValue(e.activePayload[0].payload)
              }
            }}
            onMouseLeave={() => {
              setIsHovering(false)
            }}
          >
            <defs>
              <linearGradient
                id={`colorGradient-${title.split(" ").join("-")}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Tooltip content={<CustomNullTooltip />} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              fillOpacity={0.5}
              fill={`url(#colorGradient-${title.split(" ").join("-")})`}
            />
            {/* <Line
              type="natural"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              dot={false}
            /> */}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

const CustomNullTooltip = () => {
  return <></>
}
