"use client"

import { CalendarViewCard } from "@/features/overview/components/calendar-view-card"
import { RecentActionsCard } from "@/features/overview/components/recent-actions-card"
import { UserBuckets } from "@/fetches/user/getUserBuckets"
import { ActionInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { useMemo } from "react"
import { BucketProfileCard } from "../components/bucket-profile-card"

interface AgencyOverviewDataViewClientProps {
  bucket: UserBuckets[number]
  recentActions: { thisPeriod: ActionInfo[]; lastPeriod: ActionInfo[] }
  calendarEvents?: Array<{
    id: string
    title: string
    startTime: Date
    endTime: Date
    type:
      | "post"
      | "reply"
      | "quote"
      | "repost"
      | "like"
      | "comment"
      | "upvote"
      | "downvote"
      | "sync"
      | "report"
      | "task"
    agentId?: string
    platform?: "twitter" | "instagram" | "linkedin" | "reddit"
  }>
  onBucketChange?: (newIndex: number) => void
  currentBucketIndex?: number
  totalBuckets?: number
  isLoading?: boolean
  user?: UserInfo<{ withAgencyRole: true }>
}

export function AgencyOverviewDataViewClient({
  bucket,
  recentActions,
  calendarEvents = [],
  onBucketChange,
  currentBucketIndex = 0,
  totalBuckets = 1,
  isLoading = false,
  user,
}: AgencyOverviewDataViewClientProps) {
  const opacityClass = isLoading
    ? "opacity-50 transition-opacity duration-200"
    : "opacity-100 transition-opacity duration-200"
  const currentActions = useMemo(() => {
    return recentActions.thisPeriod.slice(0, 10)
  }, [recentActions.thisPeriod])

  const handlePrevious = () => {
    if (currentBucketIndex > 0 && onBucketChange) {
      onBucketChange(currentBucketIndex - 1)
    }
  }

  const handleNext = () => {
    if (currentBucketIndex < totalBuckets - 1 && onBucketChange) {
      onBucketChange(currentBucketIndex + 1)
    }
  }

  return (
    <div className={`grid auto-rows-[280px] grid-cols-1 gap-3 md:grid-cols-4 ${opacityClass}`}>
      <BucketProfileCard
        bucket={bucket}
        onPrevious={handlePrevious}
        onNext={handleNext}
        hasPrevious={currentBucketIndex > 0}
        hasNext={currentBucketIndex < totalBuckets - 1}
        user={user}
      />
      <div className="md:col-span-2">
        <CalendarViewCard events={calendarEvents} />
      </div>
      <RecentActionsCard actions={currentActions} />
    </div>
  )
}
