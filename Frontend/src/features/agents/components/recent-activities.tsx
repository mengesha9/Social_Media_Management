"use client"

import React, { useEffect, useState } from "react"
import SectionLayout from "@/components/layout/section-layout"
import CardBackground from "@/components/interface/card/card-background"
import StandardHeader from "@/components/interface/header/standard-header"
import RecentActivitiesList from "@/components/overview/recent-activities-list"
import { createClient } from "@/lib/utils/supabase/client"

export type ActivityContent = {
  actionId: string
  timestamp: string
  agentName: string
  profile: string
  type?: string
  platform?: string
  agentId?: string
}

// Define a type for the action data
type ActionData = {
  client?: string
  username?: string
  name?: string
  user?: string
  [key: string]: unknown
}

interface RecentActivitiesProps {
  initialActivities?: ActivityContent[]
}

const RecentActivities = ({ initialActivities }: RecentActivitiesProps) => {
  const [isLoading, setIsLoading] = useState(!initialActivities)
  const [activities, setActivities] = useState<ActivityContent[]>(
    initialActivities || []
  )

  useEffect(() => {
    // If we have initial activities from the server, use those
    if (initialActivities) {
      setActivities(initialActivities)
      setIsLoading(false)
      return
    }

    // Otherwise, fetch activities from the client side
    const fetchRecentActivities = async () => {
      try {
        const supabase = createClient()

        // Get the current user
        const { data: userData } = await supabase.auth.getUser()
        if (!userData.user) {
          setIsLoading(false)
          return
        }

        // Fetch agents for this user to get their IDs
        const { data: agentsData } = await supabase
          .from("agents")
          .select("id, name")
          .eq("user_id", userData.user.id)

        if (!agentsData || agentsData.length === 0) {
          setIsLoading(false)
          return
        }

        const agentIds = agentsData.map((agent) => agent.id)

        // Fetch recent actions for these agents
        const { data: actionsData } = await supabase
          .from("actions")
          .select("id, agent_id, type, data, created_at")
          .in("agent_id", agentIds)
          .order("created_at", { ascending: false })
          .limit(4)

        if (!actionsData) {
          setIsLoading(false)
          return
        }

        // Map the actions to ActivityContent format
        const formattedActivities = actionsData.map((action) => {
          // Find the agent name for this action
          const agent = agentsData.find((a) => a.id === action.agent_id)

          // Determine platform from data or client field
          let platform = "x" // Default to X/Twitter
          if (action.data && typeof action.data === "object") {
            // Try to extract platform information from data
            const data = action.data as ActionData
            if (data.client && typeof data.client === "string") {
              platform = data.client.toLowerCase()
            }
          }

          // Get profile name
          let profileName
          if (action.data && typeof action.data === "object") {
            const data = action.data as ActionData
            profileName = data.username || data.name || data.user || platform
          } else {
            profileName = platform
          }

          return {
            actionId: action.id,
            timestamp: action.created_at,
            agentName: agent?.name || "Unknown Agent",
            profile: profileName,
            type: action.type,
            platform: platform,
            agentId: action.agent_id,
          }
        })

        setActivities(formattedActivities)
        setIsLoading(false)
      } catch (error) {
        console.error("Error fetching activities:", error)
        setIsLoading(false)
      }
    }

    fetchRecentActivities()
  }, [initialActivities])

  if (!isLoading && activities?.length === 0) {
    return null
  }

  return (
    <SectionLayout flexDirection="column" gap="sm">
      <CardBackground className="bg-white">
        <SectionLayout
          flexDirection="column"
          gap="md"
          paddingBottom="md"
          paddingTop="md"
        >
          <StandardHeader title="Recent Activities" className="justify-between">
            {/* <div className="flex items-center gap-2">
              <Button variant="outline" size="sm">
                <CalendarIcon className="w-4 h-4" />
                Today
              </Button>
              <Button variant="outline" size="sm">
                <AdjustmentsHorizontalIcon className="w-4 h-4" />
                Filters
              </Button>
            </div> */}
          </StandardHeader>
          <RecentActivitiesList activities={activities} isLoading={isLoading} />
        </SectionLayout>
      </CardBackground>
    </SectionLayout>
  )
}

export default RecentActivities
