"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { format } from "date-fns"
import { Loader2, X } from "lucide-react"
import * as React from "react"
import { toggleWhitelistAction } from "./actions"
import { getWhitelistedUsers } from "./growth-actions"

type Props = {
  agentId: string
}

type WhitelistedUser = {
  id: string
  targetUserId: string
  targetUsername: string
  targetName: string | null
  targetBio: string | null
  targetFollowerCount: number | null
  targetFollowingCount: number | null
  whitelistedAt: Date | null
  whitelistedReason: string | null
  followedAt: Date | null
}

export default function WhitelistToggle({ agentId }: Props) {
  const [username, setUsername] = React.useState("")
  const [userId, setUserId] = React.useState("")
  const [reason, setReason] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [result, setResult] = React.useState<string | null>(null)
  const [whitelistedUsers, setWhitelistedUsers] = React.useState<WhitelistedUser[]>([])
  const [loadingUsers, setLoadingUsers] = React.useState(true)
  const [removingUserId, setRemovingUserId] = React.useState<string | null>(null)

  const fetchWhitelistedUsers = React.useCallback(async () => {
    try {
      setLoadingUsers(true)
      const response = await getWhitelistedUsers(agentId)
      if (response.success && response.users) {
        setWhitelistedUsers(response.users as WhitelistedUser[])
      }
    } catch (error) {
      console.error("Failed to fetch whitelisted users:", error)
    } finally {
      setLoadingUsers(false)
    }
  }, [agentId])

  React.useEffect(() => {
    fetchWhitelistedUsers()
  }, [fetchWhitelistedUsers])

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
        // Clear form on success
        if (isWhitelisted) {
          setUsername("")
          setUserId("")
          setReason("")
        }
        // Refresh whitelisted users list
        await fetchWhitelistedUsers()
      }
    } catch {
      setResult(`Error: request failed`)
    } finally {
      setLoading(false)
    }
  }

  async function handleRemoveWhitelist(user: WhitelistedUser) {
    setRemovingUserId(user.targetUserId)
    try {
      const res = await toggleWhitelistAction({
        agentId,
        targetUserId: user.targetUserId,
        isWhitelisted: false,
      })
      if (res.success) {
        // Refresh whitelisted users list
        await fetchWhitelistedUsers()
      }
    } catch (error) {
      console.error("Failed to remove whitelist:", error)
    } finally {
      setRemovingUserId(null)
    }
  }

  return (
    <div className="grid gap-3">
      <div className="grid gap-1">
        <label className="text-sm">Username (or)</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="border-input bg-background h-9 rounded-md border px-2 text-sm"
          placeholder="@handle"
        />
      </div>
      <div className="grid gap-1">
        <label className="text-sm">User ID</label>
        <input
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="border-input bg-background h-9 rounded-md border px-2 text-sm"
          placeholder="numeric user id"
        />
      </div>
      <div className="grid gap-1">
        <label className="text-sm">Reason (optional)</label>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="border-input bg-background h-9 rounded-md border px-2 text-sm"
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

      {/* Whitelisted Users List */}
      <div className="mt-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">Whitelisted Users ({whitelistedUsers.length})</h3>
        </div>
        {loadingUsers ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="text-muted-foreground h-4 w-4 animate-spin" />
            <span className="text-muted-foreground ml-2 text-sm">Loading...</span>
          </div>
        ) : whitelistedUsers.length === 0 ? (
          <div className="text-muted-foreground rounded-md border border-dashed p-4 text-center text-sm">
            No whitelisted users yet
          </div>
        ) : (
          <div className="space-y-2">
            {whitelistedUsers.map((user) => (
              <Card key={user.id} className="border-l-primary border-l-4">
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <a
                          href={`https://twitter.com/${user.targetUsername}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold hover:underline"
                        >
                          @{user.targetUsername}
                        </a>
                      </div>
                      {user.targetName && (
                        <p className="text-muted-foreground text-sm">{user.targetName}</p>
                      )}
                      {user.whitelistedReason && (
                        <p className="text-muted-foreground mt-1 text-xs">
                          Reason: {user.whitelistedReason}
                        </p>
                      )}
                      <div className="text-muted-foreground mt-2 flex flex-wrap gap-2 text-xs">
                        {user.whitelistedAt && (
                          <span>
                            Whitelisted: {format(new Date(user.whitelistedAt), "MMM d, yyyy")}
                          </span>
                        )}
                        {user.followedAt && (
                          <span>Followed: {format(new Date(user.followedAt), "MMM d, yyyy")}</span>
                        )}
                        {user.targetFollowerCount !== null && (
                          <span>{user.targetFollowerCount.toLocaleString()} followers</span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveWhitelist(user)}
                      disabled={removingUserId === user.targetUserId}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      {removingUserId === user.targetUserId ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <X className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
