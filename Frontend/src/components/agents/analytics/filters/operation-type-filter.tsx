import { buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { HeartIcon, RepeatIcon, ReplyIcon, SendIcon } from "lucide-react"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"

export default function OperationTypeFilter() {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">Filter by action type</p>
      <div className="flex flex-wrap gap-2">
        <ActionTypeOption
          value="like"
          checked={filters.actionType.includes("like")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                actionType: [...filters.actionType, "like"],
              })
            } else {
              handleFiltersChange({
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
          value="reply"
          checked={filters.actionType.includes("reply")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                actionType: [...filters.actionType, "reply"],
              })
            } else {
              handleFiltersChange({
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
          value="post"
          checked={filters.actionType.includes("post")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                actionType: [...filters.actionType, "post"],
              })
            } else {
              handleFiltersChange({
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
          value="repost"
          checked={filters.actionType.includes("repost")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                actionType: [...filters.actionType, "repost"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                actionType: filters.actionType.filter(
                  (action) => action !== "repost"
                ),
              })
            }
          }}
        >
          <RepeatIcon /> Reposts
        </ActionTypeOption>
      </div>
    </div>
  )
}

export const ActionTypeOption = ({
  value,
  children,
  checked,
  onChange,
}: {
  value: string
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
