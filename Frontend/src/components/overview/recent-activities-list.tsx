"use client"

import React, { Fragment } from "react"
import getPublicUrl from "@/lib/getPublicUrl"
import { Skeleton } from "@/components/ui/skeleton"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { Cog8ToothIcon } from "@heroicons/react/24/outline"
import Image from "next/image"
import { ActivityContent } from "@/features/agents/components/recent-activities"
import Link from "next/link"

// Map of platform names to their logo paths
const platformLogos: Record<string, string> = {
  twitter: `${getPublicUrl()}/branding/external/illustrations/x-illustration.svg`,
  x: `${getPublicUrl()}/branding/external/illustrations/x-illustration.svg`,
  linkedin: `${getPublicUrl()}/branding/external/illustrations/linkedin-illustration.svg`,
  facebook: `${getPublicUrl()}/branding/external/illustrations/facebook-illustration.svg`,
  discord: `${getPublicUrl()}/branding/external/illustrations/discord-illustration.svg`,
  telegram: `${getPublicUrl()}/branding/external/illustrations/telegram-illustration.svg`,
  instagram: `${getPublicUrl()}/branding/external/types/instagram.svg`,
  slack: `${getPublicUrl()}/branding/external/types/slack.svg`,
}

// Map of platform names to their display names
const platformNames: Record<string, string> = {
  twitter: "X",
  x: "X",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  discord: "Discord",
  telegram: "Telegram",
  instagram: "Instagram",
  slack: "Slack",
}

const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  const now = new Date()
  const diffTime = Math.abs(now.getTime() - date.getTime())
  const diffMinutes = Math.floor(diffTime / (1000 * 60))
  const diffHours = Math.floor(diffTime / (1000 * 60 * 60))
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`
  } else if (diffHours < 24) {
    return `${diffHours}h ago`
  } else {
    return `${diffDays}d ago`
  }
}

const RecentActivitiesList = ({
  activities = [],
  isLoading,
}: {
  activities: ActivityContent[]
  isLoading: boolean
}) => {
  if (activities?.length === 0 && !isLoading) {
    return null
  }

  if (isLoading) {
    return (
      <SectionLayout flexDirection="column" gap="sm" horizontalPadding="none">
        <div className="h-[1px] bg-gray-200" />
        <div className="flex flex-row justify-between items-center">
          <div className="flex flex-row gap-3 items-center">
            <Skeleton className="w-12 h-12 rounded-lg" />
            <div className="flex flex-col gap-1">
              <div className="flex flex-row gap-2 items-end">
                <Skeleton className="w-48 h-5" />
              </div>
              <div>
                <Skeleton className="w-64 h-5" />
              </div>
            </div>
          </div>
          <Skeleton className="w-9 h-9" />
        </div>
      </SectionLayout>
    )
  }

  return (
    <SectionLayout flexDirection="column" gap="sm" horizontalPadding="none">
      <div className="h-[1px] bg-gray-200" />
      {activities.map((item, index) => (
        <Fragment key={item.actionId}>
          <div className="flex flex-row justify-between items-center">
            <div className="flex flex-row gap-3 items-center">
              <div className="w-12 h-14 rounded-lg overflow-hidden flex items-center justify-center">
                <Image
                  src={
                    platformLogos[item.platform || "x"] || platformLogos["x"]
                  }
                  alt={`${platformNames[item.platform || "x"] || "AI"} Agent`}
                  width={40}
                  height={40}
                  className="object-contain"
                />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex flex-row gap-2 items-end">
                  <h5 className="text-sm font-medium">{item.agentName}</h5>
                  <p className="text-xs text-gray-500 pb-[1px]">
                    {formatTimestamp(item.timestamp)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-700">
                    action taken on{" "}
                    <span className="font-semibold text-gray-950">
                      {platformNames[item.platform || "x"] ||
                        item.platform ||
                        "X"}
                    </span>
                  </p>
                </div>
              </div>
            </div>
            {item.agentId ? (
              <Link href={`/dashboard/ai-agents/analytics/${item.agentId}`}>
                <Button variant="outline" size="icon">
                  <Cog8ToothIcon className="w-4 h-4" />
                </Button>
              </Link>
            ) : (
              <Button variant="outline" size="icon" disabled>
                <Cog8ToothIcon className="w-4 h-4" />
              </Button>
            )}
          </div>
          {index !== activities.length - 1 && (
            <div className="h-[1px] bg-gray-200" />
          )}
        </Fragment>
      ))}
    </SectionLayout>
  )
}

export default RecentActivitiesList
