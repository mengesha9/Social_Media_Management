"use client"
import { agentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import {
  BotIcon,
  CheckCircleIcon,
  HeartIcon,
  MessageSquareQuoteIcon,
  RepeatIcon,
  MessagesSquareIcon,
  MessageSquarePlusIcon,
  XSquareIcon,
} from "lucide-react"
import { memo } from "react"
import { UseFormReturn } from "react-hook-form"
import z from "zod"

interface ActionPreviewsProps {
  form: UseFormReturn<z.infer<typeof agentBehaviorSchema>>
}

export default function ActionPreviews({ form }: ActionPreviewsProps) {
  const [
    postsPerDay,
    repliesPerDay,
    repostsPerDay,
    likesPerDay,
    quotesPerDay,
    postBehavior,
    replyBehavior,
    repostBehavior,
    likeBehavior,
    quoteBehavior,
  ] = form.watch([
    "maxPostsPerDay",
    "maxRepliesPerDay",
    "maxRepostsPerDay",
    "maxLikesPerDay",
    "maxQuotesPerDay",
    "postBehavior",
    "replyBehavior",
    "repostBehavior",
    "likeBehavior",
    "quoteBehavior",
  ])

  return (
    <div className="h-fit">
      <div className="bg-background-elevated mx-auto w-fit rounded-md border p-4">
        <table className="min-w-67 border-separate border-spacing-4">
          <thead>
            <tr>
              <th></th>
              <th className="text-muted-foreground text-sm font-medium">
                Per day
              </th>
              <th className="text-muted-foreground text-sm font-medium">
                Frequency
              </th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <ActionPreviewItem
              icon={<MessageSquarePlusIcon className="size-4.5" />}
              value={postsPerDay}
              behavior={postBehavior}
            />
            <ActionPreviewItem
              icon={<MessagesSquareIcon className="size-4.5" />}
              value={repliesPerDay}
              behavior={replyBehavior}
            />
            <ActionPreviewItem
              icon={<RepeatIcon className="size-4.5" />}
              value={repostsPerDay}
              behavior={repostBehavior}
            />
            <ActionPreviewItem
              icon={<HeartIcon className="size-4.5" />}
              value={likesPerDay}
              behavior={likeBehavior}
            />
            <ActionPreviewItem
              icon={<MessageSquareQuoteIcon className="size-4.5" />}
              value={quotesPerDay}
              behavior={quoteBehavior}
            />
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface ActionPreviewItemProps {
  icon: React.ReactNode

  value: number
  behavior: "auto" | "approval" | "disabled"
}

const getFrequencyEstimate = (value: number) => {
  // Calculate timeMax based on frequency per day
  // 48 posts per day = 30 minutes between posts
  // 12 posts per day = 2 hours between posts
  const timeMaxMinutes = (24 * 60) / value

  // Determine unit and convert if needed
  if (timeMaxMinutes <= 90) {
    const timeMax = Math.round(timeMaxMinutes)
    const timeMin = Math.round(timeMax * 0.75) // 20% less
    return [timeMax, timeMin, "mins"]
  } else {
    const timeMaxHours = timeMaxMinutes / 60
    const timeMax = Math.round(timeMaxHours * 10) / 10 // Round to 1 decimal
    const timeMin = Math.round(timeMax * 0.75 * 10) / 10 // 20% less, rounded to 1 decimal
    return [timeMax, timeMin, "hrs"]
  }
}
const ActionPreviewItem = memo(
  ({ icon, value, behavior }: ActionPreviewItemProps) => {
    const minPerDay = Math.min(value - 1, Math.floor(value * 0.75))
    const [timeMax, timeMin, unit] = getFrequencyEstimate(value)
    return (
      <tr>
        <td>{icon}</td>
        <td>{behavior === "disabled" ? "0" : `${minPerDay}-${value}`}</td>
        <td>
          {behavior === "disabled" ? "0" : `${timeMin}-${timeMax} ${unit}`}
        </td>
        <td>
          {behavior === "auto" && (
            <BotIcon className="text-foreground size-4" />
          )}
          {behavior === "approval" && (
            <CheckCircleIcon className="text-foreground size-4" />
          )}
          {behavior === "disabled" && (
            <XSquareIcon className="text-muted-foreground size-4" />
          )}
        </td>
      </tr>
    )
  }
)
