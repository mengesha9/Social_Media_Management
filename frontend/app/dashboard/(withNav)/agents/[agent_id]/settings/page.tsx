import Link from "next/link"

export default async function Page({ params }: { params: Promise<{ agent_id: string }> }) {
  const agentId = (await params).agent_id
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Agent settings</h1>
      <div className="grid gap-3">
        <Link
          href={`/dashboard/agents/${agentId}/settings/tone`}
          className="hover:bg-accent rounded-md border p-4 transition-colors"
        >
          <div className="font-medium">Tone Variants</div>
          <div className="text-muted-foreground text-sm">
            Manage tone profiles, view performance analytics, and enable auto-learning.
          </div>
        </Link>
        <Link
          href={`/dashboard/agents/${agentId}/settings/growth`}
          className="hover:bg-accent rounded-md border p-4 transition-colors"
        >
          <div className="font-medium">Growth (Follow/Unfollow)</div>
          <div className="text-muted-foreground text-sm">
            Configure follow policies, upload candidate lists, and manage whitelist.
          </div>
        </Link>
      </div>
    </div>
  )
}
