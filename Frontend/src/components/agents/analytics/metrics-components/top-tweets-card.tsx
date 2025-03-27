"use client"
import React, { useState } from "react"
import { AgentTopTweetsRow } from "@/lib/database/metrics/getAgentTopTweets"
import { format } from "date-fns"
import { CalendarIcon, ExternalLinkIcon, InfoIcon } from "lucide-react"
import {
  ArrowPathIcon,
  ChatBubbleBottomCenterTextIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import {
  Select,
  SelectItem,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { buttonVariants } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type selectedMetricType = "likes" | "replies" | "reposts"

export default function TopTweetsCard({
  topTweets,
}: {
  topTweets: AgentTopTweetsRow[]
}) {
  const [selectedMetric, setSelectedMetric] =
    useState<selectedMetricType>("likes")

  const sortedTweets = topTweets.sort((a, b) => {
    if (selectedMetric === "likes") {
      return b.likesCount - a.likesCount
    } else if (selectedMetric === "replies") {
      return b.repliesCount - a.repliesCount
    } else if (selectedMetric === "reposts") {
      return b.repostsCount - a.repostsCount
    }
    return 0
  })

  if (topTweets.length === 0) {
    return <NoTweetsYetCard />
  }
  return (
    <div className="col-span-2 bg-gray-50 border border-gray-200 rounded-lg">
      <div className="flex justify-between items-center py-0.5">
        <div className="flex gap-1 items-baseline pl-4">
          <h3 className="font-medium">Top Tweets</h3>
          <h5 className="text-xs text-muted-foreground">(Last 30 days)</h5>
        </div>
        <div className="flex gap-2 items-center pr-0.5">
          <span className="text-xs text-muted-foreground">Sort by:</span>
          <Select
            value={selectedMetric}
            onValueChange={(value) =>
              setSelectedMetric(value as selectedMetricType)
            }
          >
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="likes">
                <span className="flex gap-1.5 items-center">
                  <HeartIcon className="w-4 h-4" />
                  Likes
                </span>
              </SelectItem>
              <SelectItem value="replies">
                <span className="flex gap-1.5 items-center">
                  <ChatBubbleBottomCenterTextIcon className="w-4 h-4" />
                  Replies
                </span>
              </SelectItem>
              <SelectItem value="reposts">
                <span className="flex gap-1.5 items-center">
                  <ArrowPathIcon className="w-4 h-4" />
                  Reposts
                </span>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="bg-background relative h-52 rounded-lg border-t border-gray-200 overflow-y-auto px-4 py-2 flex flex-col gap-2">
        {sortedTweets.map((tweet) => (
          <TopTweetCardItem key={tweet.id} tweet={tweet} />
        ))}
      </div>
    </div>
  )
}

const NoTweetsYetCard = () => {
  return (
    <div className="col-span-2 bg-gray-50 border border-gray-200 rounded-lg">
      <div className="flex justify-between items-center px-4 py-1">
        <h3 className="font-medium">Top Tweets</h3>
        <div className="flex gap-2 items-center">
          <span className="text-xs text-muted-foreground">Sort by:</span>
          <Select value="likes">
            <SelectTrigger disabled className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="likes">
                <span className="flex gap-1.5 items-center">
                  <HeartIcon className="w-4 h-4" />
                  Likes
                </span>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="bg-background relative h-52 rounded-lg border-t border-gray-200 overflow-y-auto px-4 py-2 flex flex-col gap-2">
        <div className="flex flex-col gap-2 items-center justify-center h-full">
          <InfoIcon className="w-8 h-8" />
          <div className="flex flex-col gap-1 items-center">
            <span className="font-medium">No tweets yet</span>
            <span className="text-muted-foreground">
              We are still gathering your agents top tweets
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

const TopTweetCardItem = ({ tweet }: { tweet: AgentTopTweetsRow }) => {
  return (
    <div className="px-3 py-1.5 rounded-lg border border-gray-200">
      <div className="flex gap-2 items-center">
        <div className="flex-grow flex flex-col gap-4">
          <div className="font-medium">{tweet.tweet}</div>
          <div className="flex gap-4 items-center">
            <div className="flex gap-1 items-center text-xs text-muted-foreground">
              <CalendarIcon className="w-4 h-4" />
              {format(tweet.postedAt, "MMM d, yyyy")}
            </div>
            <div className="flex gap-1 items-center text-xs text-muted-foreground">
              <HeartIcon className="w-4 h-4" />
              {tweet.likesCount}
            </div>
            <div className="flex gap-1 items-center text-xs text-muted-foreground">
              <ChatBubbleBottomCenterTextIcon className="w-4 h-4" />
              {tweet.repliesCount}
            </div>
            <div className="flex gap-1 items-center text-xs text-muted-foreground">
              <ArrowPathIcon className="w-4 h-4" />
              {tweet.repostsCount}
            </div>
          </div>
        </div>
        <div className="flex-shrink-0">
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <a
                href={tweet.tweetUrl}
                target="_blank"
                className={buttonVariants({ variant: "outline", size: "icon" })}
              >
                <ExternalLinkIcon />
              </a>
            </TooltipTrigger>
            <TooltipContent>View on X</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}
