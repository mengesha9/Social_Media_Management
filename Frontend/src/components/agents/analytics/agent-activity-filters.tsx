import { buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"

import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { HeartIcon, RepeatIcon, ReplyIcon, SendIcon } from "lucide-react"

export default function AgentActivityFilters() {
  const { filters, setFilters } = useAgentAnalytics()

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">Display action types</p>
      <div className="flex flex-wrap gap-2">
        <ActionTypeOption
          checked={filters.actionType.includes("like")}
          onChange={(e) => {
            if (e) {
              setFilters({
                ...filters,
                actionType: [...filters.actionType, "like"],
              })
            } else {
              setFilters({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "like"
                ),
              })
            }
          }}
        >
          <HeartIcon /> Likes
        </ActionTypeOption>
        <ActionTypeOption
          checked={filters.actionType.includes("reply")}
          onChange={(e) => {
            if (e) {
              setFilters({
                ...filters,
                actionType: [...filters.actionType, "reply"],
              })
            } else {
              setFilters({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "reply"
                ),
              })
            }
          }}
        >
          <ReplyIcon /> Replies
        </ActionTypeOption>
        <ActionTypeOption
          checked={filters.actionType.includes("post")}
          onChange={(e) => {
            if (e) {
              setFilters({
                ...filters,
                actionType: [...filters.actionType, "post"],
              })
            } else {
              setFilters({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "post"
                ),
              })
            }
          }}
        >
          <SendIcon /> Posts
        </ActionTypeOption>
        <ActionTypeOption
          checked={filters.actionType.includes("retweet")}
          onChange={(e) => {
            if (e) {
              setFilters({
                ...filters,
                actionType: [...filters.actionType, "retweet"],
              })
            } else {
              setFilters({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "retweet"
                ),
              })
            }
          }}
        >
          <RepeatIcon /> Retweets
        </ActionTypeOption>
      </div>
    </div>
  )
}

const ActionTypeOption = ({
  children,
  checked,
  onChange,
}: {
  children: React.ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}) => {
  return (
    <label
      className={`cursor-pointer ${buttonVariants({ variant: checked ? "primary" : "outline" })}`}
    >
      <Checkbox
        className="sr-only"
        checked={checked}
        onCheckedChange={onChange}
      />
      {children}
    </label>
  )
}
