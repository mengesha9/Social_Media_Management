import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { ActivityIcon, CalendarIcon, SettingsIcon, TwitterIcon } from "lucide-react"

export default function SettingsTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <SettingsIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Model Settings</p>
            </div>
          </div>
          <div>
            <div className="text-muted-foreground text-sm">
              <p>Model: {agent.settings?.model || "Not specified"}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <TwitterIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Twitter Settings</p>
            </div>
          </div>
          <div>
            <div className="text-muted-foreground space-y-1 text-sm">
              <p>Username: {agent.settings?.TWITTER_USERNAME || "Not set"}</p>
              <p>
                Post Interval: {agent.settings?.TWITTER_POST_INTERVAL_MIN || 0}{" "}
                - {agent.settings?.TWITTER_POST_INTERVAL_MAX || 0} seconds
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <CalendarIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Daily Limits</p>
            </div>
          </div>
          <div>
            <div className="text-muted-foreground space-y-1 text-sm">
              <p>Max Posts: {agent.settings?.MAX_POSTS_PER_DAY || 0}</p>
              <p>Max Quotes: {agent.settings?.MAX_QUOTES_PER_DAY || 0}</p>
              <p>Max Likes: {agent.settings?.MAX_LIKES_PER_DAY || 0}</p>
              <p>Max Reposts: {agent.settings?.MAX_REPOSTS_PER_DAY || 0}</p>
              <p>Max Replies: {agent.settings?.MAX_REPLIES_PER_DAY || 0}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <ActivityIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Behavior Settings</p>
            </div>
          </div>
          <div>
            <div className="text-muted-foreground space-y-1 text-sm">
              <p>Post: {agent.settings?.POST_BEHAVIOR || "Not set"}</p>
              <p>Quote: {agent.settings?.QUOTE_BEHAVIOR || "Not set"}</p>
              <p>Like: {agent.settings?.LIKE_BEHAVIOR || "Not set"}</p>
              <p>Repost: {agent.settings?.REPOST_BEHAVIOR || "Not set"}</p>
              <p>Reply: {agent.settings?.REPLY_BEHAVIOR || "Not set"}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
