import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
  import { ArrowLeft} from "lucide-react"
  import { useAgentAnalytics } from "@/hooks/use-agent-analytics"

export default function AgentActivityFilters({ close }: { close: () => void }) {
  const { filters, setFilters } = useAgentAnalytics()

  const handleClearAll = () => {
    setFilters({
      actionType: ["like", "reply", "post", "retweet"],
    })
  }


  return (
    <div className="flex flex-col">
      <Button
        variant="ghost"
        onClick={close}
        className="w-fit -ml-4 text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </Button>
      <div className="flex items-center justify-between mt-1">
        <h2 className="text-lg font-semibold">Filters</h2>
        <Button variant="outline" size="sm" onClick={handleClearAll}>
          Clear all
        </Button>
      </div>
      <div className="flex flex-col gap-4 mt-4">
        <div className="flex flex-col gap-1">
          <p>Show actions</p>
          <div className="flex flex-wrap gap-2">
            <ActionTypeOption
              value="like"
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
              Likes
            </ActionTypeOption>
            <ActionTypeOption
              value="reply"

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
              Replies
            </ActionTypeOption>
            <ActionTypeOption
              value="post"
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
              Posts
            </ActionTypeOption>
            <ActionTypeOption
              value="retweet"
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
              Retweets
            </ActionTypeOption>
          </div>
        </div>
      </div>
    </div>
  )
}

const ActionTypeOption = ({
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
      className={`flex items-center text-sm gap-2 p-2 rounded-lg border focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 font-medium transition-colors select-none duration-100 bg-background cursor-pointer ${checked ? "bg-primary hover:bg-primary/90 text-primary-foreground" : "hover:bg-muted"}`}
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
