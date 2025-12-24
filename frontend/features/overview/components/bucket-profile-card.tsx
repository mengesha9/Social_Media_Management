"use client"

import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { UserBuckets } from "@/fetches/user/getUserBuckets"
import { Building2Icon, ChevronLeftIcon, ChevronRightIcon, InfoIcon } from "lucide-react"

interface BucketProfileCardProps {
  bucket: UserBuckets[number]
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
}

export function BucketProfileCard({
  bucket,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
}: BucketProfileCardProps) {
  // Get unique platforms from agents in this bucket
  const platforms = new Set(bucket.agents?.map((agent) => agent.client) || [])

  // Check if each platform has at least one active agent (status === "running")
  const getPlatformStatus = (platform: string) => {
    const platformAgents = bucket.agents?.filter((agent) => agent.client === platform) || []
    const hasActiveAgent = platformAgents.some((agent) => agent.status === "running")
    return hasActiveAgent ? "Active" : "Inactive"
  }

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case "twitter":
        return <TwitterIcon className="h-4 w-4" />
      case "linkedin":
        return <LinkedInIcon className="h-4 w-4" />
      case "reddit":
        return <RedditIcon className="h-4 w-4" />
      default:
        return null
    }
  }

  const getPlatformName = (platform: string) => {
    switch (platform) {
      case "twitter":
        return "X"
      case "linkedin":
        return "LinkedIn"
      case "reddit":
        return "Reddit"
      default:
        return platform
    }
  }

  return (
    <div className="bg-card relative flex h-full flex-col rounded-lg border p-3 sm:p-4">
      {/* Tooltip */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button className="text-muted-foreground hover:text-foreground absolute top-2 left-2 transition-colors sm:top-3 sm:left-3">
            <InfoIcon className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent variant="outline" side="bottom" sideOffset={8}>
          Bucket overview and platform status.
          <br />
          Navigate between buckets using the arrows.
        </TooltipContent>
      </Tooltip>

      {/* Navigation arrows */}
      <div className="absolute top-2 right-2 flex items-center -space-x-1 sm:top-3 sm:right-3 sm:-space-x-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 sm:h-12 sm:w-12"
          onClick={onPrevious}
          disabled={!hasPrevious}
        >
          <ChevronLeftIcon className="h-8 w-8 sm:h-12 sm:w-12" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 sm:h-12 sm:w-12"
          onClick={onNext}
          disabled={!hasNext}
        >
          <ChevronRightIcon className="h-5 w-5 sm:h-7 sm:w-7" />
        </Button>
      </div>

      {/* Main content area */}
      <div className="flex flex-1 flex-col">
        {/* Bucket name section */}
        <div className="mt-3 mb-4 flex items-center gap-3 sm:mt-4 sm:mb-6 sm:gap-4">
          {/* Icon with gradient background */}
          <div className="relative">
            <div className="from-primary/20 to-primary/5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br sm:h-16 sm:w-16">
              <Building2Icon className="text-primary h-6 w-6 sm:h-8 sm:w-8" />
            </div>
          </div>

          {/* Name */}
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-1 text-base font-semibold sm:text-lg">
              {bucket.name || "Untitled Bucket"}
            </h3>
            <span className="text-muted-foreground text-xs">
              {bucket.agents?.length || 0} agent{(bucket.agents?.length || 0) !== 1 ? "s" : ""}
            </span>
          </div>
        </div>

        {/* Platforms grid */}
        <div className="grid flex-1 grid-cols-1 gap-2 sm:gap-3">
          {Array.from(platforms).map((platform) => {
            const status = getPlatformStatus(platform)
            const isActive = status === "Active"

            return (
              <div
                key={platform}
                className="bg-muted/30 flex items-center justify-between rounded-lg p-2 sm:p-3"
              >
                <div className="flex items-center gap-2 sm:gap-3">
                  {getPlatformIcon(platform)}
                  <span className="text-xs font-medium sm:text-sm">
                    {getPlatformName(platform)}
                  </span>
                </div>
                <Badge
                  variant={isActive ? "default" : "secondary"}
                  className={
                    isActive
                      ? "border-green-500/40 bg-green-500/20 text-green-600 dark:text-green-400"
                      : "border-gray-500/40 bg-gray-500/20 text-gray-600 dark:text-gray-400"
                  }
                >
                  {status}
                </Badge>
              </div>
            )
          })}
          {platforms.size === 0 && (
            <div className="bg-muted/30 flex items-center justify-center rounded-lg p-2 sm:p-3">
              <span className="text-muted-foreground text-xs sm:text-sm">No platforms</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
