import { Metadata } from "next"
import ManualUploadModal from "@/features/settings/growth/manual-upload-modal"
import WhitelistToggle from "@/features/settings/growth/whitelist-toggle"
import FollowSettingsPanel from "@/features/settings/growth/follow-settings-panel"
import { getFollowSettings, updateFollowSettings } from "@/lib/growth/express-client"

export const metadata: Metadata = {
  title: "Agent Growth Settings",
}

type Params = { params: Promise<{ agent_id: string }> }

export default async function Page({ params }: Params) {
  const agentId = (await params).agent_id

  const res = await getFollowSettings(agentId)
  const initial = res.ok && res.body?.success ? (res.body!.settings as any) : null

  return (
    <div className="space-y-8">
Follower Farming
      {initial ? (
        <FollowSettingsPanel agentId={agentId} initial={initial} onSave={async (p) => {
          "use server"
          await updateFollowSettings({ agentId, patch: p })
        }} />
      ) : (
        <div className="text-sm text-muted-foreground"></div>
      )}

      <div className="space-y-3">
        <h2 className="text-xl font-medium">Manual follow candidates</h2>
        <p className="text-sm text-muted-foreground">
          Paste handles or upload a CSV to add curated Twitter accounts for this agent.
        </p>
        <ManualUploadModal agentId={agentId} />
      </div>

      <div className="space-y-3">
        <h2 className="text-xl font-medium">Whitelist management</h2>
        <p className="text-sm text-muted-foreground">
          Mark specific accounts as whitelisted so they will not be unfollowed during cycles.
        </p>
        <WhitelistToggle agentId={agentId} />
      </div>
    </div>
  )
}


