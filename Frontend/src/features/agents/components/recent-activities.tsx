"use client"

import React, { useEffect, useState } from "react"
import GridSection from "@/components/layout/grid/grid-section"
import SectionLayout from "@/components/layout/section-layout"
import CardBackground from "@/components/interface/card/card-background"
import StandardHeader from "@/components/interface/header/standard-header"
import { Button } from "@/components/ui/button"
import {
  CalendarIcon,
  AdjustmentsHorizontalIcon,
} from "@heroicons/react/24/outline"
import RecentActivitiesList from "@/components/overview/recent-activities-list"

const currentDate = new Date()

const randomTimestamps = [
  new Date(
    currentDate.getTime() - Math.random() * 2 * 60 * 60 * 1000
  ).toISOString(),
  new Date(
    currentDate.getTime() - Math.random() * 2 * 60 * 60 * 1000
  ).toISOString(),
  new Date(
    currentDate.getTime() - Math.random() * 2 * 60 * 60 * 1000
  ).toISOString(),
  new Date(
    currentDate.getTime() - Math.random() * 2 * 60 * 60 * 1000
  ).toISOString(),
].sort((a, b) => new Date(b).getTime() - new Date(a).getTime())

export type ActivityContent = {
  actionId: string
  timestamp: string
  agentName: string
  profile: string
}

const content: ActivityContent[] = [
  {
    actionId: "1",
    timestamp: randomTimestamps[0],
    agentName: "Agent 1",
    profile: "John Doe",
  },
  {
    actionId: "2",
    timestamp: randomTimestamps[1],
    agentName: "Agent 2",
    profile: "Jane Doe",
  },
  {
    actionId: "3",
    timestamp: randomTimestamps[2],
    agentName: "Agent 3",
    profile: "John Doe",
  },
  {
    actionId: "4",
    timestamp: randomTimestamps[3],
    agentName: "Agent 4",
    profile: "Jane Doe",
  },
]

const RecentActivities = () => {
  const [isLoading, setIsLoading] = useState(true)
  const [activities, setActivities] = useState<ActivityContent[]>([])

  useEffect(() => {
    setActivities(content)
    setIsLoading(false)
  }, [])

  if (!isLoading && activities?.length === 0) {
    return null
  }

  return (
    <GridSection columns={3} gap="sm" paddingBottom="md" paddingTop="none">
      <SectionLayout flexDirection="column" gap="sm">
        <CardBackground className="bg-white">
          <SectionLayout
            flexDirection="column"
            gap="md"
            paddingBottom="md"
            paddingTop="md"
          >
            <StandardHeader
              title="Recent Activities"
              className="justify-between"
            >
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm">
                  <CalendarIcon className="w-4 h-4" />
                  Today
                </Button>
                <Button variant="outline" size="sm">
                  <AdjustmentsHorizontalIcon className="w-4 h-4" />
                  Filters
                </Button>
              </div>
            </StandardHeader>
            <RecentActivitiesList
              activities={activities}
              isLoading={isLoading}
            />
          </SectionLayout>
        </CardBackground>
      </SectionLayout>
    </GridSection>
  )
}

export default RecentActivities
