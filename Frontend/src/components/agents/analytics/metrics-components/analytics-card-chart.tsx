"use client"

import {
  Select,
  SelectItem,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { format, isToday } from "date-fns"
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  HeartIcon,
  InfoIcon,
} from "lucide-react"
import { useState } from "react"
import { ResponsiveContainer, Tooltip, Area, AreaChart } from "recharts"

const prepareChartData = (
  data: { time: Date; value: number }[],
  period: "24h" | "7d" | "30d" | "1y"
) => {
  if (period === "24h") {
    if (data.length < 24) {
      const sortedData = [...data].sort(
        (a, b) => a.time.getTime() - b.time.getTime()
      )
      const filledData = [...sortedData]
      const lastDataPoint = sortedData[sortedData.length - 1]

      let currentTime = new Date(lastDataPoint.time)

      while (filledData.length < 24) {
        currentTime = new Date(currentTime.getTime() + 60 * 60 * 1000) // Add 1 hour
        filledData.push({
          time: currentTime,
          value: null as any,
        })
      }

      return filledData
    }
    return data.slice(-24)
  }

  if (period === "7d") {
    return data.slice(-7)
  }
}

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
  // period: "24h" | "7d" | "30d" | "1y"
  // onPeriodChange?: (value: "24h" | "7d" | "30d" | "1y") => void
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
  // period = "24h",
  // onPeriodChange,
}: Params) {
  const [isHovering, setIsHovering] = useState(false)
  const [currentlyHoveredValue, setCurrentlyHoveredValue] = useState<{
    value: number
    time: Date
  } | null>(null)

  if (!data || data.length < 4) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg">
        <div className="flex items-center justify-between px-4 py-1">
          <h2 className="font-medium">{title}</h2>
          <div className="flex items-center gap-1">
            {/* <Select value="disabled">
              <SelectTrigger disabled className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="disabled">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    24 Hours
                  </span>
                </SelectItem>
              </SelectContent>
            </Select> */}
            <Select value="disabled">
              <SelectTrigger disabled className="w-48 mr-0.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="disabled">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <HeartIcon className="w-4 h-4" />
                    Likes Received
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="bg-background h-52 p-4 rounded-lg border-t border-gray-200 flex items-center flex-col gap-2 justify-center">
          <InfoIcon className="w-8 h-8" />
          <div className="flex flex-col gap-1 items-center">
            <span className="font-medium">
              Not enough data to display chart
            </span>
            <span className="text-muted-foreground text-sm text-center">
              We are still collecting data on your agents performance. Please
              check back later.
            </span>
          </div>
        </div>
      </div>
    )
  }

  // for now, we only show 24h data
  // when we have users, we will add more periods
  const chartData = prepareChartData(data, "24h")
  const isChangePercentageValid =
    changePercentage !== Infinity &&
    changePercentage !== -Infinity &&
    !isNaN(changePercentage as number)

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg">
      <div className="flex items-center justify-between">
        <h2 className="font-medium px-4 py-2">{title}</h2>
        <div className="flex items-center gap-1">
          {/* {period && (
            <Select onValueChange={onPeriodChange} value={period}>
              <SelectTrigger className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24h">24 Hours</SelectItem>
                <SelectItem value="7d">7 Days</SelectItem>
                <SelectItem value="30d">30 Days</SelectItem>
                <SelectItem value="1y">1 Year</SelectItem>
              </SelectContent>
            </Select>
          )} */}
          {selectorValues && (
            <Select onValueChange={onSelectorChange} value={selectorValue}>
              <SelectTrigger className="w-48 mr-0.5">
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
      </div>

      <div className="bg-background relative h-52 py-2 rounded-lg border-t border-gray-200">
        <div
          className={`${isHovering ? "opacity-100 delay-100" : "opacity-0 translate-y-1"} transition-all w-full px-4 duration-150 absolute top-3 flex items-center justify-between gap-2`}
        >
          <h3 className="text-3xl font-medium">
            {currentlyHoveredValue?.value}
          </h3>
          <h3 className="text-muted-foreground text-sm">
            {currentlyHoveredValue?.time && currentlyHoveredValue.value !== null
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
          {isChangePercentageValid ? (
            <span
              style={{
                color: color,
              }}
              className="text-sm font-medium flex items-center gap-1"
            >
              {changePercentage! >= 0 ? (
                <>
                  {changePercentage?.toFixed(1)}%
                  <ArrowUpRightIcon className="w-4 h-4" />
                </>
              ) : (
                <>
                  {changePercentage?.toFixed(1)}%
                  <ArrowDownRightIcon className="w-4 h-4" />
                </>
              )}
              {changePercentage?.toFixed(1)}%
              <span className="text-muted-foreground text-sm">
                vs yesterday
              </span>
            </span>
          ) : null}
        </div>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            margin={{ top: 50, right: 40, bottom: 15, left: 0 }}
            data={chartData}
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
              dot={(props) => <BlinkingDot {...props} key={props.key} />}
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

interface BlinkingDotProps {
  cx: number
  cy: number
  stroke: string
  payload: {
    time: Date
    value: number
  }
}

const BlinkingDot = ({ cx, cy, stroke, payload }: BlinkingDotProps) => {
  if (!payload || !payload.time) return null

  const currentHour = new Date().setMinutes(0, 0, 0)
  const payloadHour = new Date(payload.time).setMinutes(0, 0, 0)

  if (currentHour !== payloadHour) return null
  if (payload.value === null) return null

  return (
    <g>
      <circle cx={cx} cy={cy} r={4} fill={stroke} />
      <circle
        cx={cx}
        cy={cy}
        r={1}
        fill="transparent"
        stroke={stroke}
        strokeWidth={3}
        opacity={1}
      >
        <animate
          attributeName="r"
          from="1"
          to="10"
          dur="6s"
          repeatCount="indefinite"
          values="1;10;10;1;1"
          keyTimes="0;0.25;0.75;1;1"
        />
        <animate
          attributeName="opacity"
          from="1"
          to="0"
          dur="6s"
          repeatCount="indefinite"
          values="1;0;0;0;1"
          keyTimes="0;0.25;0.75;1;1"
        />
      </circle>
    </g>
  )
}

const CustomNullTooltip = () => {
  return <></>
}
