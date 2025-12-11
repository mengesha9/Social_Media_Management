"use client"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { format } from "date-fns"
import { CalendarIcon, ChevronDownIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { useDailyConfig } from "./daily-config-provider"

export default function DailyTopics() {
  const { agentData, refreshAgentData } = useAgentAnalytics()
  const { localTopics, setLocalTopics } = useDailyConfig()
  const { user } = useAgentStatus()
  const [topicInput, setTopicInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [openValue, setOpenValue] = useState<string[]>([])

  // Check agency permissions
  const userRole = user.agencyRole?.role
  const isAgencyAgent = !!agentData.agencyBucketId
  const isUserInBucket = agentData.agencyBucket?.users?.some((u) => u.userId === user.id) ?? false

  // Determine if user has permission to modify daily topics
  let hasAgencyPermission = true
  let agencyPermissionReason = ""

  if (isAgencyAgent) {
    if (!userRole) {
      hasAgencyPermission = false
      agencyPermissionReason = "You do not have permission to access this agent"
    } else if (userRole === "viewer") {
      hasAgencyPermission = false
      agencyPermissionReason = "Viewers cannot modify daily topics"
    } else if (userRole !== "owner" && !isUserInBucket) {
      hasAgencyPermission = false
      agencyPermissionReason = "You must be a member of this bucket to modify daily topics"
    }
  }

  const isDisabled = isLoading || !hasAgencyPermission

  const handleAddTopic = () => {
    const trimmedTopic = topicInput.trim()
    if (!trimmedTopic) {
      return
    }

    if (localTopics.some((t) => t.topic === trimmedTopic)) {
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

    // Default expiration: end of today
    const defaultExpiration = new Date()
    defaultExpiration.setHours(23, 59, 59, 999)

    setLocalTopics([
      ...localTopics,
      {
        topic: trimmedTopic,
        expiresAt: defaultExpiration.toISOString(),
      },
    ])
    setTopicInput("")
  }

  const handleRemoveTopic = (topicToRemove: string) => {
    setLocalTopics(localTopics.filter((t) => t.topic !== topicToRemove))
  }

  const handleUpdateTopicExpiration = (topic: string, expirationDate: Date) => {
    setLocalTopics(
      localTopics.map((t) =>
        t.topic === topic
          ? {
              ...t,
              expiresAt: expirationDate.toISOString(),
            }
          : t,
      ),
    )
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

    // Validate all expiration dates are in the future
    const now = new Date()
    const invalidTopics = localTopics.filter((t) => {
      const expiryDate = new Date(t.expiresAt)
      return expiryDate < now
    })

    if (invalidTopics.length > 0) {
      toast({
        title: "Invalid expiration dates",
        description: `Some topics have expiration dates in the past. Please update them.`,
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)

    try {
      const requestBody = {
        topics: localTopics,
      }

      console.log("Sending daily topics:", JSON.stringify(requestBody, null, 2))

      const response = await fetchWithAuthClient(
        `${process.env.NEXT_PUBLIC_GO_API_URL}/agent/daily-topics/${agentData.id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        },
      )

      if (!response.ok) {
        const errorText = await response.text()
        console.error("Failed to save daily topics:", errorText)
        throw new Error(errorText || "Failed to save daily topics")
      }

      await refreshAgentData()

      const topicCount = localTopics.length
      toast({
        title: "Daily topics saved",
        description: `Your agent will focus on ${topicCount} topic${topicCount > 1 ? "s" : ""}`,
      })
    } catch (error) {
      console.error("Error saving daily topics:", error)
      const errorMessage = error instanceof Error ? error.message : "Please try again"
      toast({
        title: "Failed to save daily topics",
        description: errorMessage,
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
        },
      )

      if (!response.ok) {
        throw new Error("Failed to clear daily topics")
      }

      setLocalTopics([])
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
    <div className="w-full">
      <Accordion type="multiple" value={openValue} onValueChange={setOpenValue}>
        <AccordionItem value="daily-topics" className="rounded-lg border">
          <AccordionTrigger className="group hover:bg-muted/50 rounded-t-lg px-2 hover:no-underline md:px-4">
            <div className="flex w-full items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-start">
                  <h2 className="text-lg font-semibold">Daily Topic Focus</h2>
                  <p className="text-muted-foreground text-sm">
                    Guide your agent's content for today
                  </p>
                </div>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="border-t px-2 pt-3 pb-4 md:px-4">
            <div className="space-y-3">
              {!hasAgencyPermission && (
                <div className="bg-muted/50 text-muted-foreground rounded-md p-3 text-sm">
                  {agencyPermissionReason}
                </div>
              )}
              {localTopics.length > 0 && (
                <div className="space-y-1.5">
                  {localTopics.map((topicItem) => (
                    <div
                      key={topicItem.topic}
                      className="flex items-center gap-2 rounded-md border p-2"
                    >
                      <span className="flex-1 text-sm">{topicItem.topic}</span>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground h-7 px-2 text-xs"
                            disabled={isDisabled}
                          >
                            <CalendarIcon className="mr-1 h-3 w-3" />
                            {format(new Date(topicItem.expiresAt), "MMM d")}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="end">
                          <Calendar
                            mode="single"
                            selected={new Date(topicItem.expiresAt)}
                            onSelect={(date) => {
                              if (date) {
                                const selectedDate = new Date(date)
                                selectedDate.setHours(23, 59, 59, 999)
                                handleUpdateTopicExpiration(topicItem.topic, selectedDate)
                              }
                            }}
                            disabled={(date) => {
                              const today = new Date()
                              today.setHours(0, 0, 0, 0)
                              return date < today
                            }}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handleRemoveTopic(topicItem.topic)}
                        disabled={isDisabled}
                      >
                        <XIcon className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <Input
                  placeholder="Add topic..."
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleAddTopic()
                    }
                  }}
                  disabled={isDisabled || localTopics.length >= 5}
                  className="flex-1"
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span>
                      <Button
                        onClick={handleAddTopic}
                        disabled={!topicInput.trim() || isDisabled || localTopics.length >= 5}
                      >
                        Add
                      </Button>
                    </span>
                  </TooltipTrigger>
                  {!hasAgencyPermission && (
                    <TooltipContent>
                      <p>{agencyPermissionReason}</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              </div>

              <div className="flex gap-2 pt-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="flex-1">
                      <Button
                        onClick={handleSave}
                        disabled={isDisabled || localTopics.length === 0}
                        className="w-full"
                        loading={isLoading}
                      >
                        Save
                      </Button>
                    </span>
                  </TooltipTrigger>
                  {!hasAgencyPermission && (
                    <TooltipContent>
                      <p>{agencyPermissionReason}</p>
                    </TooltipContent>
                  )}
                </Tooltip>
                {localTopics.length > 0 && (
                  <Button onClick={handleClear} disabled={isDisabled} variant="outline" size="sm">
                    Clear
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
