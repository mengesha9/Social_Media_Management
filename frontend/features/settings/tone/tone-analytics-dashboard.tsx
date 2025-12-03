"use client"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getToneAnalytics, type TonePerformanceAnalysis } from "@/fetches/agent/getToneAnalytics"
import { toast } from "@/utils/toast"
import { ArrowDown, ArrowUp, CheckCircle2, Eye, Loader2, TrendingUp } from "lucide-react"
import { useEffect, useState } from "react"

const TONE_COLORS: Record<string, string> = {
  professional: "bg-blue-500",
  conversational: "bg-green-500",
  inspirational: "bg-purple-500",
  educational: "bg-yellow-500",
  playful: "bg-pink-500",
  philosophical: "bg-indigo-500",
  tactical: "bg-orange-500",
}

export default function ToneAnalyticsDashboard({ agentId }: { agentId: string }) {
  const [analysis, setAnalysis] = useState<TonePerformanceAnalysis | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [timeframe, setTimeframe] = useState<"week" | "month">("month")

  useEffect(() => {
    loadAnalytics()
  }, [agentId, timeframe])

  const loadAnalytics = async () => {
    setIsLoading(true)
    const { data, error } = await getToneAnalytics(agentId, timeframe)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      setAnalysis(data)
    }
    setIsLoading(false)
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!analysis) {
    return (
      <Card className="border-dashed">
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <Eye className="text-muted-foreground mb-4 h-12 w-12" />
          <h4 className="mb-2 text-lg font-semibold">Not Enough Data</h4>
          <p className="text-muted-foreground max-w-md text-sm">
            Generate at least 10 tone variants to see performance analytics. Keep creating content
            with tone variants to unlock insights.
          </p>
        </div>
      </Card>
    )
  }

  const topTones = Object.entries(analysis.statistics)
    .sort((a, b) => b[1].selectionRate - a[1].selectionRate)
    .slice(0, 3)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Tone Performance Analytics</h3>
          <p className="text-muted-foreground text-sm">
            Track which tones resonate with your audience
          </p>
        </div>
        <Tabs value={timeframe} onValueChange={(v) => setTimeframe(v as "week" | "month")}>
          <TabsList>
            <TabsTrigger value="week">Last 7 Days</TabsTrigger>
            <TabsTrigger value="month">Last 30 Days</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Top Performing Tones */}
      <div className="grid gap-4 sm:grid-cols-3">
        {topTones.map(([tone, stats], index) => (
          <Card key={tone} className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="outline" className="capitalize">
                #{index + 1}
              </Badge>
              <p className="font-semibold capitalize">{tone}</p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-xs">Selection Rate</span>
                <span className="text-sm font-semibold">
                  {(stats.selectionRate * 100).toFixed(0)}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-xs">Avg Engagement</span>
                <span className="text-sm font-semibold">
                  {(stats.avgEngagement * 100).toFixed(2)}%
                </span>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Current vs Recommended Weights */}
      <Card className="p-6">
        <div className="mb-4">
          <h4 className="mb-1 font-semibold">Tone Weight Recommendations</h4>
          <p className="text-muted-foreground text-sm">
            Based on user selection patterns and engagement data
          </p>
        </div>

        <div className="space-y-4">
          {Object.entries(analysis.statistics).map(([tone, stats]) => {
            const currentWeight =
              analysis.currentWeights[tone as keyof typeof analysis.currentWeights] || 0
            const recommendedWeight =
              analysis.recommendedWeights[tone as keyof typeof analysis.recommendedWeights] || 0
            const change = recommendedWeight - currentWeight
            const hasIncrease = change > 2
            const hasDecrease = change < -2

            return (
              <div key={tone} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`h-2 w-2 rounded-full ${TONE_COLORS[tone] || "bg-gray-500"}`} />
                    <span className="text-sm font-medium capitalize">{tone}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-muted-foreground text-xs">Current</p>
                      <p className="text-sm font-semibold">{currentWeight}%</p>
                    </div>
                    <div className="text-right">
                      <p className="text-muted-foreground text-xs">Recommended</p>
                      <div className="flex items-center gap-1">
                        <p className="text-sm font-semibold">{recommendedWeight}%</p>
                        {hasIncrease && <ArrowUp className="h-3 w-3 text-green-500" />}
                        {hasDecrease && <ArrowDown className="h-3 w-3 text-red-500" />}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex h-2 gap-2">
                  <div className="bg-muted rounded-full" style={{ width: `${currentWeight}%` }} />
                  <div
                    className={`${TONE_COLORS[tone] || "bg-gray-500"} rounded-full opacity-30`}
                    style={{ width: `${recommendedWeight}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Detailed Statistics */}
      <Card className="p-6">
        <h4 className="mb-4 font-semibold">Detailed Statistics</h4>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="px-2 py-2 text-left text-sm font-medium">Tone</th>
                <th className="px-2 py-2 text-right text-sm font-medium">Generated</th>
                <th className="px-2 py-2 text-right text-sm font-medium">Selected</th>
                <th className="px-2 py-2 text-right text-sm font-medium">Published</th>
                <th className="px-2 py-2 text-right text-sm font-medium">Selection Rate</th>
                <th className="px-2 py-2 text-right text-sm font-medium">Engagement</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(analysis.statistics).map(([tone, stats]) => (
                <tr key={tone} className="border-b last:border-b-0">
                  <td className="px-2 py-3">
                    <div className="flex items-center gap-2">
                      <div
                        className={`h-2 w-2 rounded-full ${TONE_COLORS[tone] || "bg-gray-500"}`}
                      />
                      <span className="text-sm capitalize">{tone}</span>
                    </div>
                  </td>
                  <td className="px-2 py-3 text-right text-sm">{stats.generatedCount}</td>
                  <td className="px-2 py-3 text-right text-sm">{stats.selectedCount}</td>
                  <td className="px-2 py-3 text-right text-sm">{stats.publishedCount}</td>
                  <td className="px-2 py-3 text-right text-sm font-medium">
                    {(stats.selectionRate * 100).toFixed(0)}%
                  </td>
                  <td className="px-2 py-3 text-right text-sm font-medium">
                    {(stats.avgEngagement * 100).toFixed(2)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Insights */}
      {analysis.reasoning.length > 0 && (
        <Card className="p-6">
          <h4 className="mb-3 flex items-center gap-2 font-semibold">
            <TrendingUp className="h-4 w-4" />
            Key Insights
          </h4>
          <ul className="space-y-2">
            {analysis.reasoning.map((insight, index) => (
              <li key={index} className="flex items-start gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-500" />
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
