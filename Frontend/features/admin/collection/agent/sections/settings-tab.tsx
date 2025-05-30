import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { SettingsIcon } from "lucide-react"

export default function SettingsTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <SettingsIcon className="h-5 w-5" />
          Configuration
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <h4 className="font-medium">Model Settings</h4>
            <div className="text-muted-foreground text-sm">
              <p>Model: {agent.settings?.model || "Not specified"}</p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium">Twitter Settings</h4>
            <div className="text-muted-foreground space-y-1 text-sm">
              <p>Username: {agent.settings?.TWITTER_USERNAME || "Not set"}</p>
              <p>
                Post Interval: {agent.settings?.TWITTER_POST_INTERVAL_MIN || 0}{" "}
                - {agent.settings?.TWITTER_POST_INTERVAL_MAX || 0} seconds
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium">Daily Limits</h4>
            <div className="text-muted-foreground space-y-1 text-sm">
              <p>Max Posts: {agent.settings?.MAX_POSTS_PER_DAY || 0}</p>
              <p>Max Quotes: {agent.settings?.MAX_QUOTES_PER_DAY || 0}</p>
              <p>Max Likes: {agent.settings?.MAX_LIKES_PER_DAY || 0}</p>
              <p>Max Reposts: {agent.settings?.MAX_REPOSTS_PER_DAY || 0}</p>
              <p>Max Replies: {agent.settings?.MAX_REPLIES_PER_DAY || 0}</p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium">Behavior Settings</h4>
            <div className="text-muted-foreground space-y-1 text-sm">
              <p>Post: {agent.settings?.POST_BEHAVIOR || "Not set"}</p>
              <p>Quote: {agent.settings?.QUOTE_BEHAVIOR || "Not set"}</p>
              <p>Like: {agent.settings?.LIKE_BEHAVIOR || "Not set"}</p>
              <p>Repost: {agent.settings?.REPOST_BEHAVIOR || "Not set"}</p>
              <p>Reply: {agent.settings?.REPLY_BEHAVIOR || "Not set"}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
