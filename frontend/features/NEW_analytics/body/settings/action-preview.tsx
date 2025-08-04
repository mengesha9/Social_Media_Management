"use client"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  linkedinAgentBehaviorSchema,
  twitterAgentBehaviorSchema,
} from "@/schemas/analytics/agent-settings-schema"
import {
  BotIcon,
  CheckCircleIcon,
  HeartIcon,
  MessageSquareQuoteIcon,
  RepeatIcon,
  MessagesSquareIcon,
  MessageSquarePlusIcon,
  XSquareIcon,
  InfoIcon,
} from "lucide-react"
import { memo } from "react"
import { UseFormReturn } from "react-hook-form"
import z from "zod"

type ActionPreviewsProps =
  | { form: UseFormReturn<z.infer<typeof twitterAgentBehaviorSchema>>; client: "twitter" }
  | { form: UseFormReturn<z.infer<typeof linkedinAgentBehaviorSchema>>; client: "linkedin" }

export default function ActionPreviews({ form, client }: ActionPreviewsProps) {
  return (
    <div className="h-fit">
      <div className="bg-background-elevated mx-auto w-fit rounded-md border p-4">
        <table className="min-w-67 border-separate border-spacing-4">
          <thead>
            <tr>
              <th></th>
              <th className="text-muted-foreground text-sm font-medium">
                <div className="flex items-center gap-1">
                  Per week
                  <Tooltip>
                    <TooltipTrigger>
                      <InfoIcon className="size-4" />
                    </TooltipTrigger>
                    <TooltipContent variant="outline">
                      The number of times your agent will<br />
                      perform this action per week.
                    </TooltipContent>
                  </Tooltip>
                </div>
              </th>
              <th className="text-muted-foreground text-sm font-medium">
                <div className="flex items-center gap-1">
                  Frequency
                  <Tooltip>
                    <TooltipTrigger>
                      <InfoIcon className="size-4" />
                    </TooltipTrigger>
                    <TooltipContent variant="outline">
                      Roughly how often your agent will<br />
                      perform this action.
                    </TooltipContent>
                  </Tooltip>
                </div>
              </th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <WatchItems client={client} form={form as any} />
          </tbody>
        </table>
      </div>
    </div>
  )
}

type WatchItemsProps =
  | { form: UseFormReturn<z.infer<typeof twitterAgentBehaviorSchema>>; client: "twitter" }
  | { form: UseFormReturn<z.infer<typeof linkedinAgentBehaviorSchema>>; client: "linkedin" }

const WatchItems = ({ client, form }: WatchItemsProps) => {
  if (client === "twitter") {
    const [
      postsPerWeek,
      repliesPerWeek,
      repostsPerWeek,
      likesPerWeek,
      quotesPerWeek,
      postBehavior,
      replyBehavior,
      repostBehavior,
      likeBehavior,
      quoteBehavior,
    ] = form.watch([
      "maxPostsPerWeek",
      "maxRepliesPerWeek",
      "maxRepostsPerWeek",
      "maxLikesPerWeek",
      "maxQuotesPerWeek",
      "postBehavior",
      "replyBehavior",
      "repostBehavior",
      "likeBehavior",
      "quoteBehavior",
    ])
    return (
      <>
        <ActionPreviewItem
          icon={<MessageSquarePlusIcon className="size-4.5" />}
          value={postsPerWeek}
          behavior={postBehavior}
        />
        <ActionPreviewItem
          icon={<MessagesSquareIcon className="size-4.5" />}
          value={repliesPerWeek}
          behavior={replyBehavior}
        />
        <ActionPreviewItem
          icon={<RepeatIcon className="size-4.5" />}
          value={repostsPerWeek}
          behavior={repostBehavior}
        />
        <ActionPreviewItem
          icon={<HeartIcon className="size-4.5" />}
          value={likesPerWeek}
          behavior={likeBehavior}
        />
        <ActionPreviewItem
          icon={<MessageSquareQuoteIcon className="size-4.5" />}
          value={quotesPerWeek}
          behavior={quoteBehavior}
        />
      </>
    )
  }
  if (client === "linkedin") {
    const [postsPerWeek, postBehavior] = form.watch(["maxPostsPerWeek", "postBehavior"])
    return (
      <ActionPreviewItem
        icon={<MessageSquarePlusIcon className="size-4.5" />}
        value={postsPerWeek}
        behavior={postBehavior}
      />
    )
  }
}

interface ActionPreviewItemProps {
  icon: React.ReactNode
  value: number
  behavior: "auto" | "approval" | "disabled" | "draft"
}

const getFrequencyEstimate = (value: number) => {
  // Calculate timeMax based on frequency per week
  // 7 posts per week = 1 per day
  // 1 post per week = 1 per week
  const daysPerAction = 7 / value

  // Determine unit and convert if needed
  if (daysPerAction < 1) {
    // Multiple times per day
    const hoursPerAction = daysPerAction * 24
    const timeMax = Math.round(hoursPerAction * 10) / 10
    const timeMin = Math.round(timeMax * 0.75 * 10) / 10
    return [timeMax, timeMin, "hrs"]
  } else if (daysPerAction < 7) {
    // Every few days
    const timeMax = Math.round(daysPerAction * 10) / 10
    const timeMin = Math.round(timeMax * 0.75 * 10) / 10
    return [timeMax, timeMin, "days"]
  } else {
    // Weekly
    return [7, 7, "days"]
  }
}

const ActionPreviewItem = memo(({ icon, value, behavior }: ActionPreviewItemProps) => {
  const minPerWeek = Math.min(value - 1, Math.floor(value * 0.75))
  const [timeMax, timeMin, unit] = getFrequencyEstimate(value)
  return (
    <tr>
      <td>{icon}</td>
      <td>{behavior === "disabled" ? "0" : `${minPerWeek}-${value}`}</td>
      <td>{behavior === "disabled" ? "0" : `${timeMin}-${timeMax} ${unit}`}</td>
      <td>
        {behavior === "auto" && (
          <Tooltip>
            <TooltipTrigger>
              <BotIcon className="text-foreground size-4" />
            </TooltipTrigger>
            <TooltipContent variant="outline">
              Auto mode - Agent acts independently
            </TooltipContent>
          </Tooltip>
        )}
        {behavior === "approval" && (
          <Tooltip>
            <TooltipTrigger>
              <CheckCircleIcon className="text-foreground size-4" />
            </TooltipTrigger>
            <TooltipContent variant="outline">
              Approval mode - Requires your approval
            </TooltipContent>
          </Tooltip>
        )}
        {behavior === "disabled" && (
          <Tooltip>
            <TooltipTrigger>
              <XSquareIcon className="text-muted-foreground size-4" />
            </TooltipTrigger>
            <TooltipContent variant="outline">
              Disabled - This action is turned off
            </TooltipContent>
          </Tooltip>
        )}
      </td>
    </tr>
  )
})
