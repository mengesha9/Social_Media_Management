"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { format } from "date-fns"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

type ChartDataPoint = {
  time: Date
  value: number
}

interface AnalyticsChartProps {
  title: string
  description?: string
  data: ChartDataPoint[]
  color?: string
  className?: string
  formatYAxis?: (value: number) => string
}

export default function AnalyticsChart({
  title,
  description,
  data,
  color = "#8884d8",
  className = "",
  formatYAxis = (value: number) => value.toLocaleString(),
}: AnalyticsChartProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient
                id={`gradient-${title.toLowerCase().replace(" ", "")}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="5%" stopColor={color} stopOpacity={0.8} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis
              dataKey="time"
              tickFormatter={(time) => format(new Date(time), "MMM d")}
              className="text-xs"
            />
            <YAxis tickFormatter={formatYAxis} className="text-xs" />
            <Tooltip
              labelFormatter={(value) => format(new Date(value), "PPP p")}
              formatter={(value: number) => [formatYAxis(value), title]}
              contentStyle={{
                backgroundColor: "var(--background)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
              }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              fillOpacity={1}
              fill={`url(#gradient-${title.toLowerCase().replace(" ", "")})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
