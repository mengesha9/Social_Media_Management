"use client"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
        title: "Success",
        description: "Growth settings saved successfully",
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
          <Checkbox
            checked={form.enabled}
            onCheckedChange={(checked) => set("enabled", checked === true)}
          />
          <span className="text-sm">Enabled</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="text-sm">Policy</label>
          <Select
            value={form.unfollowPolicy}
            onValueChange={(value) => set("unfollowPolicy", value)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unfollow_all_after_grace">
                Unfollow all after grace (default)
              </SelectItem>
              <SelectItem value="non_reciprocators_only">Only non-reciprocators</SelectItem>
              <SelectItem value="keep_mutual_engagers">Keep mutual engagers</SelectItem>
              <SelectItem value="retain_whitelist_only">Retain whitelist only</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-sm">Mode</label>
          <Select value={form.mode} onValueChange={(value) => set("mode", value as any)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="disabled">Disabled</SelectItem>
              <SelectItem value="manual_approval">Manual approval</SelectItem>
              <SelectItem value="auto">Auto</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <label className="text-sm">Daily follow limit</label>
          <Input
            type="number"
            value={form.dailyFollowLimit}
            onChange={(e) => set("dailyFollowLimit", Number(e.target.value || 0))}
            min={0}
          />
        </div>
        <div>
          <label className="text-sm">Daily unfollow limit</label>
          <Input
            type="number"
            value={form.dailyUnfollowLimit}
            onChange={(e) => set("dailyUnfollowLimit", Number(e.target.value || 0))}
            min={0}
          />
        </div>
        <div>
          <label className="text-sm">Min delay (s)</label>
          <Input
            type="number"
            value={form.minDelaySeconds}
            onChange={(e) => set("minDelaySeconds", Number(e.target.value || 0))}
            min={0}
          />
        </div>
        <div>
          <label className="text-sm">Max delay (s)</label>
          <Input
            type="number"
            value={form.maxDelaySeconds}
            onChange={(e) => set("maxDelaySeconds", Number(e.target.value || 0))}
            min={0}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <div>
          <label className="text-sm">Grace period (days)</label>
          <Input
            type="number"
            value={form.gracePeriodDays}
            onChange={(e) => set("gracePeriodDays", Number(e.target.value || 0))}
            min={0}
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
