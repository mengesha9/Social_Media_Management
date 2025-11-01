"use client"

import React, { useState, useEffect } from "react"
import { toast } from "@/utils/toast"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { XIcon, Info, ChevronDownIcon } from "lucide-react"
import { useAgentAnalytics } from "../../analytics-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useDailyConfig } from "./daily-config-provider"

export default function DailyTopics() {
  const { agentData, refreshAgentData } = useAgentAnalytics()
  const { localTopics, setLocalTopics, expiresAt, setExpiresAt } = useDailyConfig()
  const [topicInput, setTopicInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [openValue, setOpenValue] = useState<string[]>([])

  const handleAddTopic = () => {
    const trimmedTopic = topicInput.trim()
    if (!trimmedTopic) {
      return
    }

    if (localTopics.includes(trimmedTopic)) {
      toast({
        title: "Duplicate topic",
        description: "This topic has already been added",
        variant: "destructive",
      })
      return
    }

    if (localTopics.length >= 5) {
      toast({
        title: "Maximum topics reached",
        description: "You can add up to 5 daily topics",
        variant: "destructive",
      })
      return
    }

    setLocalTopics([...localTopics, trimmedTopic])
    setTopicInput("")
  }

  const handleRemoveTopic = (topicToRemove: string) => {
    setLocalTopics(localTopics.filter((topic) => topic !== topicToRemove))
  }

  const handleSave = async () => {
    if (localTopics.length === 0) {
      toast({
        title: "No topics added",
        description: "Please add at least one topic before saving",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)

    try {
      // Set expiry to end of day (23:59:59)
      const expiry = new Date()
      expiry.setHours(23, 59, 59, 999)

      const response = await fetchWithAuthClient(
        `${process.env.NEXT_PUBLIC_GO_API_URL}/agent/daily-topics/${agentData.id}`,
        {
          method: "POST",
          body: JSON.stringify({
            topics: localTopics,
            expiresAt: expiry.toISOString(),
          }),
        }
      )

      if (!response.ok) {
        throw new Error("Failed to save daily topics")
      }

      setExpiresAt(expiry.toISOString())
      await refreshAgentData()

      toast({
        title: "Daily topics saved",
        description: `Your agent will focus on ${localTopics.length} topic${localTopics.length > 1 ? "s" : ""} today`,
      })
    } catch (error) {
      toast({
        title: "Failed to save daily topics",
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
        `${process.env.NEXT_PUBLIC_GO_API_URL}/agent/daily-topics/${agentData.id}`,
        {
          method: "DELETE",
        }
      )

      if (!response.ok) {
        throw new Error("Failed to clear daily topics")
      }

      setLocalTopics([])
      setExpiresAt(null)
      await refreshAgentData()

      toast({
        title: "Daily topics cleared",
        description: "Your agent will use default topic selection",
      })
    } catch (error) {
      toast({
        title: "Failed to clear daily topics",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="bg-card rounded-lg border">
      <Accordion type="multiple" value={openValue} onValueChange={setOpenValue}>
        <AccordionItem value="daily-topics" className="border-0">
          <AccordionTrigger className="group hover:bg-muted/50 rounded-t-lg px-4 hover:no-underline">
            <div className="flex w-full items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-start">
                  <h3 className="font-semibold text-base">Daily Topic Focus</h3>
                  <p className="text-muted-foreground text-xs">
                    Guide your agent's content for today
                  </p>
                </div>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4 border-t">
            <Alert className="border-info bg-info/5 mb-4 mt-4 flex items-center gap-3 [&>svg]:static [&>svg~*]:pl-0 [&>svg+div]:translate-y-0">
              <Info className="text-info size-4 shrink-0" />
              <AlertDescription className="text-xs">
                Specify topics for your agent to focus on today. Your agent will prioritize these
                topics when creating posts and interactions. Topics expire at the end of the day.
              </AlertDescription>
            </Alert>
            <div className="space-y-3">

            {localTopics.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {localTopics.map((topic) => (
                  <Badge key={topic} variant="secondary" className="gap-1 pl-3 pr-2 py-1">
                    <span>{topic}</span>
                    <button
                      onClick={() => handleRemoveTopic(topic)}
                      className="hover:bg-muted rounded-full p-0.5"
                      disabled={isLoading}
                    >
                      <XIcon className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="topic-input" className="text-sm">
                Add Topic (up to 5)
              </Label>
              <div className="flex gap-2 items-center">
                <Input
                  id="topic-input"
                  placeholder="e.g., AI advancements, product launches"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleAddTopic()
                    }
                  }}
                  disabled={isLoading || localTopics.length >= 5}
                  className="flex-1"
                />
                <Button
                  onClick={handleAddTopic}
                  disabled={!topicInput.trim() || isLoading || localTopics.length >= 5}
                  className="h-10"
                >
                  Add
                </Button>
              </div>
            </div>

            {expiresAt && (
              <p className="text-xs text-muted-foreground">
                Topics expire: {new Date(expiresAt).toLocaleString()}
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <Button
                onClick={handleSave}
                disabled={isLoading || localTopics.length === 0}
                className="flex-1"
                loading={isLoading}
              >
                Save Topics
              </Button>
              {localTopics.length > 0 && (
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
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
    </div>
  )
}
