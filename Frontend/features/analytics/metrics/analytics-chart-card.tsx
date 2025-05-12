"use client"
import {
  Select,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import { AgentMetricsType } from "@/types/agent"
import {
  ArrowPathIcon,
  ChatBubbleBottomCenterTextIcon,
  DocumentTextIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import { format, isToday } from "date-fns"
import { ArrowDownRightIcon, ArrowUpRightIcon, InfoIcon } from "lucide-react"
import { useState } from "react"
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts"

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

const chartOptions = [
  {
    label: "Likes Received",
    value: "likesReceivedCount",
    icon: <HeartIcon className="h-4 w-4" />,
  },
  {
    label: "Reposts Received",
    value: "repostsReceivedCount",
    icon: <ArrowPathIcon className="h-4 w-4" />,
  },
  {
    label: "Replies Received",
    value: "repliesReceivedCount",
    icon: <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />,
  },
  {
    label: "Posts Created",
    value: "postsSentCount",
    icon: <DocumentTextIcon className="h-4 w-4" />,
  },
  {
    label: "Likes Sent",
    value: "likesSentCount",
    icon: <HeartIcon className="h-4 w-4" />,
  },
  {
    label: "Reposts Sent",
    value: "repostsSentCount",
    icon: <ArrowPathIcon className="h-4 w-4" />,
  },
  {
    label: "Replies Sent",
    value: "repliesSentCount",
    icon: <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />,
  },
] as {
  label: string
  value:
    | "likesReceivedCount"
    | "repostsReceivedCount"
    | "repliesReceivedCount"
    | "postsSentCount"
    | "likesSentCount"
    | "repostsSentCount"
    | "repliesSentCount"
  icon: React.ReactNode
}[]

// the ts-ignores are just up to getting the right keyof type
export default function AnalyticsCardChart({
  data,
}: {
  data: AgentMetricsType
}) {
  const [selectedChart, setSelectedChart] = useState<
    (typeof chartOptions)[number]["value"]
  >(chartOptions[0].value)
  const [isHovering, setIsHovering] = useState(false)
  const [currentlyHoveredValue, setCurrentlyHoveredValue] = useState<{
    value: number
    time: Date
  } | null>(null)

  const chartData = data.metrics.map((metric) => ({
    time: metric.time,
    value: metric[selectedChart],
  }))

  if (chartData.length < 4) {
    return (
      <div className="bg-accent-background rounded-lg border">
        <div className="flex items-center justify-between px-4 py-1">
          <h2 className="font-medium">Engagement</h2>
          <div className="flex items-center gap-1">
            <Select value="disabled">
              <SelectTrigger disabled className="mr-0.5 w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="disabled">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <HeartIcon className="h-4 w-4" />
                    Likes Received
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="bg-background flex h-52 flex-col items-center justify-center gap-2 rounded-lg border-t p-4">
          <InfoIcon className="h-8 w-8" />
          <div className="flex flex-col items-center gap-1">
            <span className="font-medium">
              Not enough data to display chart
            </span>
            <span className="text-muted-foreground text-center text-sm">
              We are still collecting data on your agents performance. Please
              check back later.
            </span>
          </div>
        </div>
      </div>
    )
  }

  const preparedChartData = prepareChartData(chartData, "24h")
  const isChangePercentageValid =
    data.changePercentage[selectedChart] !== Infinity &&
    data.changePercentage[selectedChart] !== -Infinity &&
    !isNaN(data.changePercentage[selectedChart] as number)
  const color =
    data.changePercentage[selectedChart] >= 0 ? "#17B26A" : "#F04438"

  return (
    <div className="bg-accent-background rounded-lg border">
      <div className="flex items-center justify-between">
        <h2 className="px-4 py-2 font-medium">Engagement</h2>
        <div className="flex items-center gap-1">
          <Select
            onValueChange={(value) => setSelectedChart(value as any)}
            value={selectedChart}
          >
            <SelectTrigger className="mr-0.5 w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {chartOptions.map((value) => (
                <SelectItem key={value.label} value={value.value}>
                  <span className="flex items-center gap-2">
                    {value.icon}
                    {value.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="bg-background relative h-52 rounded-lg border-t py-2">
        <div
          className={`${isHovering ? "opacity-100 delay-100" : "translate-y-1 opacity-0"} absolute top-3 flex w-full items-center justify-between gap-2 px-4 transition-all duration-150`}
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
          className={`${isHovering ? "translate-y-1 opacity-0" : "opacity-100 delay-100"} absolute top-3 flex w-full items-center gap-2 px-4 transition-all duration-150`}
        >
          <h3 className="text-3xl font-medium">
            {data.currentSum[selectedChart]}
          </h3>
          {isChangePercentageValid ? (
            <span
              style={{
                color: color,
              }}
              className="flex items-center gap-1 text-sm font-medium"
            >
              {data.changePercentage[selectedChart] >= 0 ? (
                <>
                  {data.changePercentage[selectedChart]?.toFixed(1)}%
                  <ArrowUpRightIcon className="h-4 w-4" />
                </>
              ) : (
                <>
                  {data.changePercentage[selectedChart]?.toFixed(1)}%
                  <ArrowDownRightIcon className="h-4 w-4" />
                </>
              )}
              {data.changePercentage[selectedChart].toFixed(1)}%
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
                id={`colorGradient-engagement`}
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
              fill={`url(#colorGradient-engagement)`}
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
