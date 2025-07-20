import React, { useEffect, useState } from "react"
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { InferSelectModel } from "@squib/db"
import { brigsTable } from "@squib/db"
import { Brain, Calendar, AlertCircle, Sparkles, Loader2 } from "lucide-react"
import { format } from "date-fns"
import { generateMBTI } from "@/mutations/agent/generateMBTI"
import { toast } from "@/utils/toast"
import { getBrigs } from "@/fetches/agent/getBrigs"

type BrigsData = InferSelectModel<typeof brigsTable>

interface RadarDataPoint {
  dimension: string
  score: number
  fullMark: 100
}

function extractScore(value: string | null): number {
  if (!value) return 0
  return parseInt(value, 10)
}

function extractDimension(value: string | null): string {
  if (!value) return ""
  const parts = value.split("% ")
  return parts.length > 1 ? parts[1] : ""
}

interface AgentBrigsProps {
  agentId: string
}

export default function AgentBrigs({ agentId }: AgentBrigsProps) {
  const [data, setData] = useState<BrigsData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)

  async function loadBrigsData() {
    try {
      setLoading(true)
      const result = await getBrigs(agentId)

      if (result.error) {
        setError(result.error)
      } else {
        setData(result.data || [])
      }
    } catch (err) {
      setError("Failed to fetch MBTI data")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBrigsData()
  }, [agentId])

  async function handleGenerateMBTI() {
    setIsGenerating(true)
    try {
      const result = await generateMBTI(agentId)

      if (result.error) {
        toast({
          title: "Error",
          description: result.error,
          variant: "destructive",
        })
      } else {
        toast({
          title: "Success",
          description: "MBTI assessment completed successfully!",
          variant: "success",
        })
        // Reload the data to show the new result
        await loadBrigsData()
      }
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to generate MBTI assessment",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            MBTI Personality Analysis
          </CardTitle>
          <CardDescription>Myers-Briggs Type Indicator assessment results</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex h-64 items-center justify-center">
            <div className="border-primary h-8 w-8 animate-spin rounded-full border-b-2"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            MBTI Personality Analysis
          </CardTitle>
          <CardDescription>Myers-Briggs Type Indicator assessment results</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex h-64 flex-col items-center justify-center text-center">
            <AlertCircle className="text-muted-foreground mb-4 h-12 w-12" />
            <p className="text-lg font-medium">Error loading MBTI data</p>
            <p className="text-muted-foreground text-sm">{error}</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            MBTI Personality Analysis
          </CardTitle>
          <CardDescription>Myers-Briggs Type Indicator assessment results</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex h-64 flex-col items-center justify-center text-center">
            <Brain className="text-muted-foreground mb-4 h-12 w-12" />
            <p className="text-lg font-medium">No MBTI data found</p>
            <p className="text-muted-foreground mb-4 text-sm">
              This agent hasn't completed an MBTI assessment yet. Complete the personality test to
              see the results here.
            </p>
            <Button
              onClick={handleGenerateMBTI}
              disabled={isGenerating}
              className="flex items-center gap-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating Assessment...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate MBTI Assessment
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Get the most recent MBTI result
  const latestResult = data.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0]

  // Transform the data for the radar chart
  const radarData: RadarDataPoint[] = [
    {
      dimension: extractDimension(latestResult.energy) || "Energy",
      score: extractScore(latestResult.energy),
      fullMark: 100,
    },
    {
      dimension: extractDimension(latestResult.mind) || "Mind",
      score: extractScore(latestResult.mind),
      fullMark: 100,
    },
    {
      dimension: extractDimension(latestResult.nature) || "Nature",
      score: extractScore(latestResult.nature),
      fullMark: 100,
    },
    {
      dimension: extractDimension(latestResult.tactics) || "Tactics",
      score: extractScore(latestResult.tactics),
      fullMark: 100,
    },
    {
      dimension: extractDimension(latestResult.identity) || "Identity",
      score: extractScore(latestResult.identity),
      fullMark: 100,
    },
  ]

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              MBTI Personality Analysis
            </CardTitle>
            <CardDescription className="flex items-center gap-2">
              <span>Myers-Briggs Type Indicator: {latestResult.mbti}</span>
              <span className="flex items-center gap-1 text-xs">
                <Calendar className="h-3 w-3" />
                {format(new Date(latestResult.createdAt), "MMM d, yyyy")}
              </span>
            </CardDescription>
          </div>
          <Button
            onClick={handleGenerateMBTI}
            disabled={isGenerating}
            size="sm"
            variant="outline"
            className="flex items-center gap-2"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                New Assessment
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-6">
          <div className="h-96 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} margin={{ top: 10, right: 80, bottom: 10, left: 80 }}>
                <PolarGrid />
                <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 16 }} className="text-sm" />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tick={{ fontSize: 10 }}
                  className="text-xs"
                />
                <Radar
                  name="MBTI Scores"
                  dataKey="score"
                  stroke="#8884d8"
                  fill="#8884d8"
                  fillOpacity={0.3}
                  strokeWidth={2}
                />
                <Tooltip
                  formatter={(value: number) => [`${value}`, "Score"]}
                  labelFormatter={(label: string) => `${label}`}
                  contentStyle={{
                    backgroundColor: "white",
                    border: "1px solid #e2e8f0",
                    borderRadius: "8px",
                    color: "#8884d8",
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="w-80">
            <Card className="transition-all duration-200 hover:-translate-y-1 hover:scale-105 hover:shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Personality</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-48 overflow-y-auto">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {latestResult.personality || "No personality description available."}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="mt-4 transition-all duration-200 hover:-translate-y-1 hover:scale-105 hover:shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Role</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-48 overflow-y-auto">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {latestResult.role || "No role description available."}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Additional info */}
        <div className="bg-muted/50 mt-4 rounded-lg p-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-medium">Personality Type: {latestResult.mbti}</p>
              <p className="text-muted-foreground">
                {data.length > 1
                  ? `${data.length} assessments completed`
                  : "1 assessment completed"}
              </p>
            </div>
            <div>
              <p className="font-medium">Last Assessment</p>
              <p className="text-muted-foreground">
                {format(new Date(latestResult.createdAt), "MMMM d, yyyy 'at' h:mm a")}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
