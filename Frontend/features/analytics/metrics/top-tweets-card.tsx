"use client"
import React, { useState } from "react"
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
import { TopTweetsType } from "@/types/agent"

type selectedMetricType = "likes" | "replies" | "reposts"

export default function TopTweetsCard({ data }: { data: TopTweetsType }) {
  const [selectedMetric, setSelectedMetric] =
    useState<selectedMetricType>("likes")

  const sortedTweets = data.sort((a, b) => {
    if (selectedMetric === "likes") {
      return b.likesCount - a.likesCount
    } else if (selectedMetric === "replies") {
      return b.repliesCount - a.repliesCount
    } else if (selectedMetric === "reposts") {
      return b.repostsCount - a.repostsCount
    }
    return 0
  })

  if (data.length === 0) {
    return <NoTweetsYetCard />
  }
  return (
    <div className="bg-accent-background col-span-2 rounded-lg border">
      <div className="flex items-center justify-between py-0.5">
        <div className="flex items-baseline gap-1 pl-4">
          <h3 className="font-medium">Top Tweets</h3>
          <h5 className="text-muted-foreground text-xs">(Last 30 days)</h5>
        </div>
        <div className="flex items-center gap-2 pr-0.5">
          <span className="text-muted-foreground text-xs">Sort by:</span>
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
                <span className="flex items-center gap-1.5">
                  <HeartIcon className="h-4 w-4" />
                  Likes
                </span>
              </SelectItem>
              <SelectItem value="replies">
                <span className="flex items-center gap-1.5">
                  <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
                  Replies
                </span>
              </SelectItem>
              <SelectItem value="reposts">
                <span className="flex items-center gap-1.5">
                  <ArrowPathIcon className="h-4 w-4" />
                  Reposts
                </span>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="bg-background relative flex h-52 flex-col gap-2 overflow-y-auto rounded-lg border-t px-4 py-2">
        {sortedTweets.map((tweet) => (
          <TopTweetCardItem key={tweet.id} tweet={tweet} />
        ))}
      </div>
    </div>
  )
}

const NoTweetsYetCard = () => {
  return (
    <div className="bg-accent-background col-span-2 rounded-lg border">
      <div className="flex items-center justify-between px-4 py-1">
        <h3 className="font-medium">Top Tweets</h3>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs">Sort by:</span>
          <Select value="likes">
            <SelectTrigger disabled className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="likes">
                <span className="flex items-center gap-1.5">
                  <HeartIcon className="h-4 w-4" />
                  Likes
                </span>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="bg-background relative flex h-52 flex-col gap-2 overflow-y-auto rounded-lg border-t px-4 py-2">
        <div className="flex h-full flex-col items-center justify-center gap-2">
          <InfoIcon className="h-8 w-8" />
          <div className="flex flex-col items-center gap-1">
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
const TopTweetCardItem = ({ tweet }: { tweet: TopTweetsType[number] }) => {
  return (
    <div className="rounded-lg border px-3 py-1.5">
      <div className="flex items-center gap-2">
        <div className="flex flex-grow flex-col gap-4">
          <div className="font-medium">{tweet.tweet}</div>
          <div className="flex items-center gap-4">
            <div className="text-muted-foreground flex items-center gap-1 text-xs">
              <CalendarIcon className="h-4 w-4" />
              {format(tweet.postedAt, "MMM d, yyyy")}
            </div>
            <div className="text-muted-foreground flex items-center gap-1 text-xs">
              <HeartIcon className="h-4 w-4" />
              {tweet.likesCount}
            </div>
            <div className="text-muted-foreground flex items-center gap-1 text-xs">
              <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
              {tweet.repliesCount}
            </div>
            <div className="text-muted-foreground flex items-center gap-1 text-xs">
              <ArrowPathIcon className="h-4 w-4" />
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
