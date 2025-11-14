"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { toggleWhitelistAction } from "./actions"

type Props = {
  agentId: string
}

export default function WhitelistToggle({ agentId }: Props) {
  const [username, setUsername] = React.useState("")
  const [userId, setUserId] = React.useState("")
  const [reason, setReason] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [result, setResult] = React.useState<string | null>(null)

  async function onToggle(isWhitelisted: boolean) {
    setLoading(true)
    setResult(null)
    try {
      const res = await toggleWhitelistAction({
        agentId,
        targetUsername: username || undefined,
        targetUserId: userId || undefined,
        isWhitelisted,
        reason: reason || undefined,
      })
      if (!res.success) {
        setResult(`Error: ${res.error || "failed"}`)
      } else {
        const b = res.data as any
        setResult(
          `Success: ${b?.isWhitelisted ? "whitelisted" : "removed"} (${b?.updatedCount ?? 0} records) for ${b?.targetUserId}`,
        )
      }
    } catch {
      setResult(`Error: request failed`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid gap-3">
      <div className="grid gap-1">
        <label className="text-sm">Username (or)</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          placeholder="@handle"
        />
      </div>
      <div className="grid gap-1">
        <label className="text-sm">User ID</label>
        <input
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          placeholder="numeric user id"
        />
      </div>
      <div className="grid gap-1">
        <label className="text-sm">Reason (optional)</label>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          placeholder="manual / VIP / etc."
        />
      </div>
      <div className="flex gap-2">
        <Button variant="primary" loading={loading} onClick={() => onToggle(true)}>
          Whitelist
        </Button>
        <Button variant="outline" loading={loading} onClick={() => onToggle(false)}>
          Remove whitelist
        </Button>
      </div>
      {result && <div className="text-sm">{result}</div>}
    </div>
  )
}



