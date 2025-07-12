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
              <th className="text-muted-foreground text-sm font-medium">Per day</th>
              <th className="text-muted-foreground text-sm font-medium">Frequency</th>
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
        {behavior === "auto" && <BotIcon className="text-foreground size-4" />}
        {behavior === "approval" && <CheckCircleIcon className="text-foreground size-4" />}
        {behavior === "disabled" && <XSquareIcon className="text-muted-foreground size-4" />}
      </td>
    </tr>
  )
})
