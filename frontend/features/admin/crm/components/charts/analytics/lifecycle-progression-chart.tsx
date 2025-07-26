"use client"

import { useEffect, useState } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RefreshCw, TrendingUp, Calendar } from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import {
  fetchContactLifecycleHistory,
  fetchContactsLifecycleHistory,
  fetchLifecycleFunnelData,
} from "@/fetches/crm/getContactLifecycleHistoryClient"
import { ContactLifecycleJourney } from "@/fetches/crm/getContactLifecycleHistory"

const STAGE_COLORS = {
  lead: "#3B82F6",
  demo: "#8B5CF6",
  customer: "#10B981",
  future: "#F59E0B",
  networking: "#F97316",
  internal: "#6B7280",
  hiring: "#EC4899",
  quickchat: "#06B6D4",
  discover: "#6366F1",
  catchall: "#EF4444",
  other: "#64748B",
}

interface LifecycleProgressionChartProps {
  className?: string
}

interface TimelineData {
  date: string
  [key: string]: string | number
}

interface StageTransitionData {
  contact: string
  stages: Array<{
    stage: string
    startDate: string
    endDate: string | null
    duration: number
    order: number
  }>
}

export default function LifecycleProgressionChart({
  className,
}: LifecycleProgressionChartProps) {
  const [contacts, setContacts] = useState<ContactLifecycleJourney[]>([])
  const [selectedContact, setSelectedContact] = useState<string>("all")
  const [chartType, setChartType] = useState<
    "timeline" | "funnel" | "individual"
  >("timeline")
  const [timelineData, setTimelineData] = useState<TimelineData[]>([])
  const [funnelData, setFunnelData] = useState<any[]>([])
  const [individualData, setIndividualData] =
    useState<StageTransitionData | null>(null)
  const [loading, setLoading] = useState(false)

  // Load contacts and process data
  const loadData = async () => {
    setLoading(true)
    try {
      // Get all contacts with their lifecycle history
      const result = await fetchContactsLifecycleHistory({ limit: 100 })
      if (result?.data) {
        setContacts(result.data)
        processTimelineData(result.data)
      }

      // Get funnel data
      const funnel = await fetchLifecycleFunnelData()
      if (funnel) {
        processFunnelData(funnel)
      }
    } catch (error) {
      console.error("Error loading lifecycle data:", error)
    } finally {
      setLoading(false)
    }
  }

  // Process data for timeline chart (stage distribution over time)
  const processTimelineData = (journeys: ContactLifecycleJourney[]) => {
    const dateMap = new Map<string, Record<string, number>>()

    journeys.forEach((journey) => {
      journey.history.forEach((entry) => {
        const date = new Date(entry.changedAt).toISOString().split("T")[0]

        if (!dateMap.has(date)) {
          dateMap.set(date, {})
        }

        const dayData = dateMap.get(date)!
        dayData[entry.newStage] = (dayData[entry.newStage] || 0) + 1
      })
    })

    const timeline = Array.from(dateMap.entries())
      .map(([date, stages]) => ({
        date,
        ...stages,
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-30) // Last 30 days

    setTimelineData(timeline)
  }

  // Process data for funnel chart
  const processFunnelData = (funnel: any) => {
    const data = funnel.stageDistribution.map((item: any) => ({
      stage: item.stage,
      count: item.count,
      fill:
        STAGE_COLORS[item.stage as keyof typeof STAGE_COLORS] ||
        STAGE_COLORS.other,
    }))
    setFunnelData(data)
  }

  // Process data for individual contact progression
  const processIndividualData = async (contactId: string) => {
    const contact = contacts.find((c) => c.contactId === contactId)
    if (!contact) return

    const stages = contact.history.map((entry, index) => ({
      stage: entry.newStage,
      startDate: entry.changedAt,
      endDate: contact.history[index + 1]?.changedAt || null,
      duration: contact.stageDurations[index]?.durationDays || 0,
      order: index,
    }))

    setIndividualData({
      contact: contact.contactName,
      stages,
    })
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (selectedContact !== "all" && chartType === "individual") {
      processIndividualData(selectedContact)
    }
  }, [selectedContact, chartType, contacts])

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    })
  }

  const renderTimelineChart = () => (
    <ResponsiveContainer width="100%" height={400}>
      <AreaChart data={timelineData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis
          dataKey="date"
          tickFormatter={formatDate}
          interval="preserveStartEnd"
        />
        <YAxis />
        <Tooltip
          labelFormatter={(value) => `Date: ${formatDate(value as string)}`}
          formatter={(value, name) => [value, `${name} contacts`]}
        />
        <Legend />
        {Object.keys(STAGE_COLORS).map((stage) => (
          <Area
            key={stage}
            type="monotone"
            dataKey={stage}
            stackId="1"
            stroke={STAGE_COLORS[stage as keyof typeof STAGE_COLORS]}
            fill={STAGE_COLORS[stage as keyof typeof STAGE_COLORS]}
            fillOpacity={0.6}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )

  const renderFunnelChart = () => (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Pie Chart */}
      <div>
        <h4 className="mb-4 font-medium">Stage Distribution</h4>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={funnelData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ stage, percent }) =>
                `${stage} ${(percent * 100).toFixed(0)}%`
              }
              outerRadius={80}
              fill="#8884d8"
              dataKey="count"
            >
              {funnelData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Bar Chart */}
      <div>
        <h4 className="mb-4 font-medium">Contact Counts by Stage</h4>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={funnelData} margin={{ bottom: 30 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="stage" interval={0} angle={-20} dy={5} />
            <YAxis />
            <Tooltip />
            <Bar dataKey="count" fill="#8884d8">
              {funnelData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )

  const renderIndividualChart = () => {
    if (!individualData)
      return (
        <div className="py-8 text-center">
          Select a contact to view their progression
        </div>
      )

    const chartData = individualData.stages.map((stage, index) => ({
      order: index + 1,
      stage: stage.stage,
      duration: stage.duration,
      startDate: stage.startDate,
      color:
        STAGE_COLORS[stage.stage as keyof typeof STAGE_COLORS] ||
        STAGE_COLORS.other,
    }))

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h4 className="font-medium">Journey for: {individualData.contact}</h4>
          <div className="flex items-center space-x-2">
            <Calendar className="text-muted-foreground h-4 w-4" />
            <span className="text-muted-foreground text-sm">
              {individualData.stages.length} stages •{" "}
              {individualData.stages.reduce((sum, s) => sum + s.duration, 0)}{" "}
              total days
            </span>
          </div>
        </div>

        {/* Stage progression timeline */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-4">
          {individualData.stages.map((stage, index) => (
            <div key={index} className="flex min-w-fit items-center space-x-2">
              <div className="flex flex-col items-center space-y-2">
                <Badge
                  style={{
                    backgroundColor:
                      STAGE_COLORS[stage.stage as keyof typeof STAGE_COLORS] ||
                      STAGE_COLORS.other,
                    color: "white",
                  }}
                >
                  {stage.stage}
                </Badge>
                <div className="text-center text-xs">
                  <div className="font-medium">{stage.duration} days</div>
                  <div className="text-muted-foreground">
                    {formatDate(stage.startDate)}
                  </div>
                </div>
              </div>
              {index < individualData.stages.length - 1 && (
                <div className="h-0.5 min-w-8 flex-1 bg-gray-300"></div>
              )}
            </div>
          ))}
        </div>

        {/* Duration chart */}
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="stage" />
            <YAxis label={{ value: "Days", angle: -90, position: "left" }} />
            <Tooltip
              formatter={(value, name) => [`${value} days`, "Duration"]}
              labelFormatter={(label) => `Stage: ${label}`}
            />
            <Bar dataKey="duration" fill="#8884d8">
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    )
  }

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center space-x-2">
              <TrendingUp className="h-5 w-5" />
              <span>Lifecycle Progression Analytics</span>
            </CardTitle>
            <CardDescription>
              Visual analysis of contact lifecycle stage progressions over time
            </CardDescription>
          </div>

          <Button
            onClick={loadData}
            disabled={loading}
            variant="outline"
            size="sm"
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>

        {/* Controls */}
        <div className="flex space-x-4">
          <Select
            value={chartType}
            onValueChange={(value: any) => setChartType(value)}
          >
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Chart Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="timeline">Timeline View</SelectItem>
              <SelectItem value="funnel">Funnel Analysis</SelectItem>
              <SelectItem value="individual">Individual Journey</SelectItem>
            </SelectContent>
          </Select>

          {chartType === "individual" && (
            <Select value={selectedContact} onValueChange={setSelectedContact}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Select Contact" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Contacts</SelectItem>
                {contacts.map((contact) => (
                  <SelectItem key={contact.contactId} value={contact.contactId}>
                    {contact.contactName} ({contact.currentStage})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="mr-2 h-6 w-6 animate-spin" />
            <span>Loading analytics...</span>
          </div>
        ) : (
          <div>
            {chartType === "timeline" && renderTimelineChart()}
            {chartType === "funnel" && renderFunnelChart()}
            {chartType === "individual" && renderIndividualChart()}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
