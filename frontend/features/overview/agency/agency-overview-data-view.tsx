"use client"

import { getBucketActions, getBucketScheduledActions } from "@/fetches/agency/getBucketActions"
import { UserBuckets } from "@/fetches/user/getUserBuckets"
import { UserInfo } from "@/types/user"
import { transformActionToCalendarEvent } from "@/utils/transformActionToCalendarEvent"
import { addWeeks, endOfWeek, startOfWeek } from "date-fns"
import { useEffect, useState } from "react"
import {
  BucketProfileCardSkeleton,
  CalendarViewCardSkeleton,
  RecentActionsCardSkeleton,
} from "../components/skeleton-cards"
import { AgencyOverviewDataViewClient } from "./agency-overview-data-view-client"

interface AgencyOverviewDataViewProps {
  bucket: UserBuckets[number]
  onBucketChange?: (newIndex: number) => void
  currentBucketIndex?: number
  totalBuckets?: number
  user?: UserInfo<{ withAgencyRole: true }>
}

export default function AgencyOverviewDataView({
  bucket,
  onBucketChange,
  currentBucketIndex = 0,
  totalBuckets = 1,
  user,
}: AgencyOverviewDataViewProps) {
  const [recentActions, setRecentActions] = useState<{
    thisPeriod: any[]
    lastPeriod: any[]
  }>({ thisPeriod: [], lastPeriod: [] })
  const [calendarEvents, setCalendarEvents] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [previousData, setPreviousData] = useState<{
    recentActions: { thisPeriod: any[]; lastPeriod: any[] }
    calendarEvents: any[]
  } | null>(null)

  useEffect(() => {
    async function fetchData() {
      setIsLoading(true)
      try {
        const now = new Date()
        const from = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
        const to = new Date(now)

        const { data: actionsData, error } = await getBucketActions(bucket.id, from, to, true)
        if (!error && actionsData) {
          setRecentActions({
            thisPeriod: actionsData.thisPeriod || [],
            lastPeriod: actionsData.lastPeriod || [],
          })
        }

        const weekStart = startOfWeek(now)
        const weekEnd = endOfWeek(addWeeks(now, 4))

        const { data: scheduledActions } = await getBucketScheduledActions(
          bucket.id,
          weekStart,
          weekEnd,
        )

        const events =
          scheduledActions
            ?.map(transformActionToCalendarEvent)
            .filter((event): event is NonNullable<typeof event> => event !== null) || []

        setCalendarEvents(events)

        setPreviousData({
          recentActions: {
            thisPeriod: actionsData?.thisPeriod || [],
            lastPeriod: actionsData?.lastPeriod || [],
          },
          calendarEvents: events,
        })
      } catch (error) {
        console.error("Error fetching bucket data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [bucket.id])

  const displayData = isLoading && previousData ? previousData : { recentActions, calendarEvents }

  if (isLoading && !previousData) {
    return (
      <div className="grid auto-rows-[280px] grid-cols-1 gap-3 md:grid-cols-4">
        <BucketProfileCardSkeleton />
        <div className="md:col-span-2">
          <CalendarViewCardSkeleton />
        </div>
        <RecentActionsCardSkeleton />
      </div>
    )
  }

  return (
    <AgencyOverviewDataViewClient
      bucket={bucket}
      recentActions={displayData.recentActions}
      calendarEvents={displayData.calendarEvents}
      onBucketChange={onBucketChange}
      currentBucketIndex={currentBucketIndex}
      totalBuckets={totalBuckets}
      isLoading={isLoading}
      user={user}
    />
  )
}
