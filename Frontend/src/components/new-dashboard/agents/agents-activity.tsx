import { cn } from "@/lib/utils"
import { mediaSlugs } from "@/new-src/constants/agents/types"
import { formatDateProximity } from "@/new-src/utils/helper"
import { LayoutContentCard } from "../layouts/layout-content"
import MediaIcon from "../media/media-icon"
import { Button } from "../ui/button"

type MockActivity = {
  id: string
  agent: string
  platform: mediaSlugs
  actionDate?: Date
}

const mockActivity: MockActivity[] = [
  {
    id: "1",
    agent: "Agent 1",
    platform: "x",
    actionDate: new Date("2025-03-29"),
  },
  {
    id: "2",
    agent: "Agent 2",
    platform: "x",
    actionDate: new Date("2025-03-28"),
  },
  {
    id: "3",
    agent: "Agent 1",
    platform: "x",
    actionDate: new Date("2025-03-22"),
  },
  {
    id: "4",
    agent: "Agent 1",
    platform: "x",
    actionDate: new Date("2025-03-21"),
  },
  {
    id: "5",
    agent: "Agent 2",
    platform: "x",
    actionDate: new Date("2025-02-29"),
  },
]

export default function AgentsActivity() {
  return (
    <LayoutContentCard className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">Recent Activity</h2>
      <div className="flex flex-col gap-0">
        {mockActivity.map((activity) => (
          <AgentsActivityItem
            key={activity.id}
            name={activity.agent}
            platform={activity.platform}
            className={"border-t border-gray-200"}
            actionDate={activity.actionDate}
          />
        ))}
      </div>
    </LayoutContentCard>
  )
}

export function AgentsActivityItem({
  name,
  platform,
  className,
  actionDate,
}: {
  name: string
  platform: mediaSlugs
  className?: string
  actionDate?: Date
}) {
  return (
    <div
      className={cn(
        "flex flex-row items-center justify-between gap-2 py-6",
        className
      )}
    >
      <div className="flex flex-row items-center gap-4">
        <MediaIcon media={platform} color="#000000" width={32} height={32} />
        <div className="flex flex-col gap-1">
          <div className="flex flex-row items-center gap-2">
            <span className="text-md font-medium">{name}</span>
            <span className="text-xs text-gray-500">
              {actionDate ? formatDateProximity(actionDate) : "N/A"}
            </span>
          </div>
          <span className="text-xs text-gray-500">
            Action taken on{" "}
            <span className="font-medium text-gray-900">{platform.toUpperCase()}</span>
          </span>
        </div>
      </div>
      <Button variant="outline" size="sm">
        View
      </Button>
    </div>
  )
}
