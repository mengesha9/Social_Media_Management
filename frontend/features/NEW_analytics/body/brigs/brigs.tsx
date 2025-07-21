import React, { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Brain, Calendar, AlertCircle, ChevronRight, ChevronLeft } from "lucide-react"
import { format } from "date-fns"
import BrigsRadarChart from "./brigsRadarChart"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { useBrigsData } from "@/hooks/use-brigs-data"

export default function AgentBrigs() {
  const { agentData } = useAgentAnalytics()
  const { data: radarData, 
    loading, 
    error,
    latestResult } = useBrigsData(agentData.characterId!)

  const [showPersonality, setShowPersonality] = useState(true)

  // Two breakpoints: 1400px for middle area, 768px for mobile
  const [isMobile, setIsMobile] = useState(false)
  React.useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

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

  if (!radarData || !latestResult) {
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
              This agent hasn't completed an MBTI assessment yet. Check back later.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              MBTI Personality Analysis: {latestResult.mbti}
            </CardTitle>
            <CardDescription className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-xs">
                <Calendar className="h-3 w-3" />
                {format(new Date(latestResult.createdAt), "MMM d, yyyy")}
              </span>
            </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <div className={`flex gap-6 ${isMobile ? "flex-col" : "flex-row items-center justify-center"}`}>
          <div className={`h-[280px] min-h-[280px] ${isMobile ? "w-full" : "w-[60rem] max-w-[50vw]"}`}>
            <BrigsRadarChart data={radarData} />
          </div>
          {isMobile ? (
            <>
              <Card className="w-full h-60 md:w-80">
                <CardHeader>
                  <CardTitle className="text-lg">Personality</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap h-48 overflow-y-auto">
                    {latestResult.personality || "No personality description available."}
                  </p>
                </CardContent>
              </Card>
              <Card className="w-full h-60 md:w-80">
                <CardHeader>
                  <CardTitle className="text-lg">Role</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap h-48 overflow-y-auto">
                    {latestResult.role || "No role description available."}
                  </p>
                </CardContent>
              </Card>
            </>
          ) : (
            <div className="w-full flex flex-col items-end min-w-0">
              <Card className="w-full min-w-0 max-w-[28rem] h-50">
                <CardHeader className="h-7">
                  <div className="flex items-center justify-between w-full">
                    <CardTitle className="text-lg">{showPersonality ? "Personality" : "Role"}</CardTitle>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setShowPersonality((v) => !v)}
                      aria-label="Flip card"
                    >
                      {showPersonality ? <ChevronRight className="w-6 h-6" /> : <ChevronLeft className="w-6 h-6" />}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap h-22 overflow-y-auto">
                    {showPersonality
                      ? (latestResult.personality || "No personality description available.")
                      : (latestResult.role || "No role description available.")}
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
