import { cn } from "@/lib/utils"
import { RecentActivity } from "@/new-src/actions/types/overview"
import { mediaSlugs } from "@/new-src/constants/agents/types"
import { formatDateProximity } from "@/new-src/utils/helper"
import { LayoutContentCard } from "../layouts/layout-content"
import MediaIcon from "../media/media-icon"
import { Button } from "../ui/button"

export default function AgentsActivity({
  recentActivities = [],
}: {
  recentActivities: RecentActivity[]
}) {
  console.log(recentActivities)
  return (
    <LayoutContentCard className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">Recent Activity</h2>
      <div className="flex flex-col gap-0">
        {recentActivities.map((activity) => (
          <AgentsActivityItem
            key={activity.actionId}
            name={activity.agentName}
            platform={activity.platform as mediaSlugs}
            className={"border-t border-gray-200"}
            actionDate={new Date(activity.timestamp)}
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
  if (platform === "twitter") {
    platform = "x"
  }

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
            <span className="font-medium text-gray-900">
              {platform.charAt(0).toUpperCase() + platform.slice(1)}
            </span>
          </span>
        </div>
      </div>
      <Button variant="outline" size="sm">
        View
      </Button>
    </div>
  )
}
