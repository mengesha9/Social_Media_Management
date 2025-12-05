"use client"

import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"
import * as React from "react"

type FollowSettings = {
  agentId: string
  enabled: boolean
  mode: "disabled" | "manual_approval" | "auto" | string
  dailyFollowLimit: number
  dailyUnfollowLimit: number
  minDelaySeconds: number
  maxDelaySeconds: number
  unfollowPolicy:
    | "unfollow_all_after_grace"
    | "keep_mutual_engagers"
    | "non_reciprocators_only"
    | "retain_whitelist_only"
    | string
  gracePeriodDays: number
  minRelevanceScore: number
  pauseOnRateLimit: boolean
  pauseOnErrors: boolean
  errorThreshold: number
}

type Props = {
  agentId: string
  initial: FollowSettings
  onSave: (patch: Partial<FollowSettings>) => Promise<void>
}

export default function FollowSettingsPanel({ agentId, initial, onSave }: Props) {
  const [form, setForm] = React.useState<FollowSettings>(initial)
  const [saving, setSaving] = React.useState(false)

  function set<K extends keyof FollowSettings>(key: K, val: FollowSettings[K]) {
    setForm((prev) => ({ ...prev, [key]: val }))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      // compute patch vs initial
      const patch: Partial<FollowSettings> = {}
      ;(
        [
          "enabled",
          "mode",
          "dailyFollowLimit",
          "dailyUnfollowLimit",
          "minDelaySeconds",
          "maxDelaySeconds",
          "unfollowPolicy",
          "gracePeriodDays",
          "minRelevanceScore",
          "pauseOnRateLimit",
          "pauseOnErrors",
          "errorThreshold",
        ] as (keyof FollowSettings)[]
      ).forEach((k) => {
        if (form[k] !== (initial as any)[k]) {
          ;(patch as any)[k] = (form as any)[k]
        }
      })
      await onSave(patch)
      toast({
        title: "Settings saved",
        variant: "success",
      })
    } catch (err: any) {
      toast({
        title: "Failed to save settings",
        description: err?.message || "An unexpected error occurred.",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="grid gap-4 rounded-md border p-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-medium">Follow feature</div>
          <div className="text-muted-foreground text-sm">
            Enable automated follow/unfollow for this agent
          </div>
        </div>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => set("enabled", e.target.checked)}
          />
          <span className="text-sm">Enabled</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="text-sm">Policy</label>
          <select
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.unfollowPolicy}
            onChange={(e) => set("unfollowPolicy", e.target.value)}
          >
            <option value="unfollow_all_after_grace">Unfollow all after grace (default)</option>
            <option value="non_reciprocators_only">Only non-reciprocators</option>
            <option value="keep_mutual_engagers">Keep mutual engagers</option>
            <option value="retain_whitelist_only">Retain whitelist only</option>
          </select>
        </div>
        <div>
          <label className="text-sm">Mode</label>
          <select
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.mode}
            onChange={(e) => set("mode", e.target.value as any)}
          >
            <option value="disabled">Disabled</option>
            <option value="manual_approval">Manual approval</option>
            <option value="auto">Auto</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <label className="text-sm">Daily follow limit</label>
          <input
            type="number"
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.dailyFollowLimit}
            onChange={(e) => set("dailyFollowLimit", Number(e.target.value || 0))}
            min={0}
          />
        </div>
        <div>
          <label className="text-sm">Daily unfollow limit</label>
          <input
            type="number"
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.dailyUnfollowLimit}
            onChange={(e) => set("dailyUnfollowLimit", Number(e.target.value || 0))}
            min={0}
          />
        </div>
        <div>
          <label className="text-sm">Min delay (s)</label>
          <input
            type="number"
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.minDelaySeconds}
            onChange={(e) => set("minDelaySeconds", Number(e.target.value || 0))}
            min={0}
          />
        </div>
        <div>
          <label className="text-sm">Max delay (s)</label>
          <input
            type="number"
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.maxDelaySeconds}
            onChange={(e) => set("maxDelaySeconds", Number(e.target.value || 0))}
            min={0}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <div>
          <label className="text-sm">Grace period (days)</label>
          <input
            type="number"
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.gracePeriodDays}
            onChange={(e) => set("gracePeriodDays", Number(e.target.value || 0))}
            min={0}
          />
        </div>
        <div>
          <label className="text-sm">Min relevance score (0–1)</label>
          <input
            type="number"
            step="0.05"
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.minRelevanceScore}
            onChange={(e) => set("minRelevanceScore", Number(e.target.value || 0))}
            min={0}
            max={1}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm">Pause on rate limit</label>
          <input
            type="checkbox"
            checked={form.pauseOnRateLimit}
            onChange={(e) => set("pauseOnRateLimit", e.target.checked)}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm">Pause on errors</label>
          <input
            type="checkbox"
            checked={form.pauseOnErrors}
            onChange={(e) => set("pauseOnErrors", e.target.checked)}
          />
        </div>
        <div>
          <label className="text-sm">Error threshold</label>
          <input
            type="number"
            className="border-input h-9 w-full rounded-md border px-2"
            value={form.errorThreshold}
            onChange={(e) => set("errorThreshold", Number(e.target.value || 1))}
            min={1}
            max={1000}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={saving}>
          Save settings
        </Button>
      </div>
    </form>
  )
}
