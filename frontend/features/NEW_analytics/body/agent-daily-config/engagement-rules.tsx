"use client"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { ChevronDownIcon, Info } from "lucide-react"
import React, { useEffect, useRef, useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { useDailyConfig } from "./daily-config-provider"

export default function EngagementRules() {
  const { agentData, refreshAgentData } = useAgentAnalytics()
  const { localTopics } = useDailyConfig()
  const [guidelines, setGuidelines] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [openValue, setOpenValue] = useState<string[]>([])
  const activeDailyTopicsRef = useRef<string[]>([])
  const prevActiveDailyTopicsKeyRef = useRef<string>("")

  // Get existing engagement rules from agentData
  const character = agentData?.character as any
  const existingRules = React.useMemo(() => {
    return character?.dailyEngagementRules || []
  }, [character?.dailyEngagementRules])

  // Use local topics instead of fetching from agentData
  // This allows instant reactivity when topics are added/removed
  // Filter out expired topics
  const activeDailyTopics = React.useMemo(() => {
    const now = new Date()
    return localTopics
      .filter((topicItem) => {
        const expiryDate = new Date(topicItem.expiresAt)
        return now <= expiryDate
      })
      .map((topicItem) => topicItem.topic)
      .sort() // Sort for stable comparison
  }, [localTopics])

  const activeDailyTopicsKey = React.useMemo(() => activeDailyTopics.join(","), [activeDailyTopics])

  useEffect(() => {
    activeDailyTopicsRef.current = activeDailyTopics
  }, [activeDailyTopics])

  // Load existing engagement rules
  useEffect(() => {
    if (existingRules && Array.isArray(existingRules) && existingRules.length > 0) {
      const rulesMap: Record<string, string> = {}
      existingRules.forEach((rule: { topic: string; guideline: string }) => {
        rulesMap[rule.topic] = rule.guideline
      })
      setGuidelines(rulesMap)
    }
  }, [existingRules])

  // Clean up guidelines when topics are removed
  useEffect(() => {
    if (activeDailyTopicsKey === prevActiveDailyTopicsKeyRef.current) {
      return
    }

    prevActiveDailyTopicsKeyRef.current = activeDailyTopicsKey
    const currentTopics = activeDailyTopicsRef.current

    setGuidelines((prev) => {
      const activeTopicsSet = new Set(currentTopics)
      const prevTopics = Object.keys(prev)

      const needsCleanup = prevTopics.some((topic) => !activeTopicsSet.has(topic))

      if (!needsCleanup) {
        return prev
      }

      const newGuidelines: Record<string, string> = {}
      // Only keep guidelines for topics that are still in activeDailyTopics
      currentTopics.forEach((topic) => {
        if (prev[topic]) {
          newGuidelines[topic] = prev[topic]
        }
      })
      return newGuidelines
    })
  }, [activeDailyTopicsKey])

  const handleGuidelineChange = (topic: string, value: string) => {
    setGuidelines((prev) => ({
      ...prev,
      [topic]: value,
    }))
  }

  const handleSave = async () => {
    setIsLoading(true)

    try {
      // Convert guidelines object to array format, but ONLY for active daily topics
      const rulesArray = Object.entries(guidelines)
        .filter(([topic, guideline]) => {
          // Only include if topic is in active daily topics AND has a guideline
          return activeDailyTopics.includes(topic) && guideline.trim() !== ""
        })
        .map(([topic, guideline]) => ({
          topic,
          guideline: guideline.trim(),
        }))

      const response = await fetchWithAuthClient(
        `${process.env.NEXT_PUBLIC_GO_API_URL}/agent/engagement-rules/${agentData.id}`,
        {
          method: "POST",
          body: JSON.stringify({
            rules: rulesArray,
          }),
        },
      )

      if (!response.ok) {
        throw new Error("Failed to save engagement rules")
      }

      await refreshAgentData()

      toast({
        title: "Engagement rules saved",
        description: `Saved guidelines for ${rulesArray.length} topic${rulesArray.length !== 1 ? "s" : ""}`,
      })
    } catch (error) {
      toast({
        title: "Failed to save engagement rules",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleClear = async () => {
    setIsLoading(true)

    try {
      const response = await fetchWithAuthClient(
        `${process.env.NEXT_PUBLIC_GO_API_URL}/agent/engagement-rules/${agentData.id}`,
        {
          method: "DELETE",
        },
      )

      if (!response.ok) {
        throw new Error("Failed to clear engagement rules")
      }

      setGuidelines({})
      await refreshAgentData()

      toast({
        title: "Engagement rules cleared",
        description: "Your agent will use default engagement behavior",
      })
    } catch (error) {
      toast({
        title: "Failed to clear engagement rules",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Don't show if no active daily topics
  if (activeDailyTopics.length === 0) {
    return null
  }

  const hasAnyGuidelines = Object.values(guidelines).some((g) => g.trim() !== "")

  return (
    <div className="bg-card rounded-lg border">
      <Accordion type="multiple" value={openValue} onValueChange={setOpenValue}>
        <AccordionItem value="engagement-rules" className="border-0">
          <AccordionTrigger className="group hover:bg-muted/50 rounded-t-lg px-4 hover:no-underline">
            <div className="flex w-full items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-start">
                  <h3 className="text-base font-semibold">Daily Engagement Guidelines</h3>
                  <p className="text-muted-foreground text-xs">
                    Customize how your agent responds to each topic
                  </p>
                </div>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="border-t px-4 pb-4">
            <Alert className="border-info bg-info/5 mt-4 mb-4 flex items-center gap-3 [&>svg]:static [&>svg+div]:translate-y-0 [&>svg~*]:pl-0">
              <Info className="text-info size-4 shrink-0" />
              <AlertDescription className="text-xs">
                Set specific guidelines for how your agent should engage with each daily topic.
                Leave blank to use default behavior.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              {activeDailyTopics.map((topic: string) => (
                <div key={topic} className="space-y-2">
                  <Label htmlFor={`guideline-${topic}`} className="text-sm font-medium">
                    {topic}
                  </Label>
                  <Textarea
                    id={`guideline-${topic}`}
                    placeholder="e.g., Be witty and use pop culture references. Keep responses punchy and engaging."
                    value={guidelines[topic] || ""}
                    onChange={(e) => handleGuidelineChange(topic, e.target.value)}
                    disabled={isLoading}
                    className="min-h-[80px] resize-none"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-4">
              <Button
                onClick={handleSave}
                disabled={isLoading}
                className="flex-1"
                loading={isLoading}
              >
                Save Guidelines
              </Button>
              {hasAnyGuidelines && (
                <Button
                  onClick={handleClear}
                  disabled={isLoading}
                  variant="outline"
                  className="flex-1"
                >
                  Clear All
                </Button>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}
