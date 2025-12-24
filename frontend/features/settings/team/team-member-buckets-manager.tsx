"use client"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import updateTeamMemberBuckets from "@/mutations/team/updateTeamMemberBuckets"
import { useState } from "react"
import { toast } from "sonner"

type TeamMember = {
  userId: string
  role: "owner" | "admin" | "member" | "viewer"
  email: string
  fullName: string | null
  createdAt: Date
  buckets: Array<{ id: string; name: string }>
}

type Bucket = {
  id: string
  name: string
}

interface TeamMemberBucketsManagerProps {
  member: TeamMember
  buckets: Bucket[]
  onBucketsUpdated: (updatedBuckets: Array<{ id: string; name: string }>) => void
}

export default function TeamMemberBucketsManager({
  member,
  buckets,
  onBucketsUpdated,
}: TeamMemberBucketsManagerProps) {
  const [selectedBucketIds, setSelectedBucketIds] = useState<Set<string>>(
    new Set(member.buckets.map((b) => b.id)),
  )
  const [isLoading, setIsLoading] = useState(false)

  const handleToggleBucket = (bucketId: string, checked: boolean) => {
    const newSelected = new Set(selectedBucketIds)
    if (checked) {
      newSelected.add(bucketId)
    } else {
      newSelected.delete(bucketId)
    }
    setSelectedBucketIds(newSelected)
  }

  const handleSelectAll = () => {
    if (selectedBucketIds.size === buckets.length) {
      setSelectedBucketIds(new Set())
    } else {
      setSelectedBucketIds(new Set(buckets.map((b) => b.id)))
    }
  }

  const handleSave = async () => {
    setIsLoading(true)
    const bucketIds = Array.from(selectedBucketIds)
    const { error } = await updateTeamMemberBuckets(member.userId, bucketIds)
    setIsLoading(false)

    if (error) {
      toast.error("Failed to update bucket assignments")
      return
    }

    const updatedBuckets = buckets
      .filter((b) => selectedBucketIds.has(b.id))
      .map((b) => ({ id: b.id, name: b.name }))
    onBucketsUpdated(updatedBuckets)
    toast.success("Bucket assignments updated successfully")
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Bucket Access</span>
        <Button variant="outline" size="sm" onClick={handleSelectAll}>
          {selectedBucketIds.size === buckets.length ? "Deselect All" : "Select All"}
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        {buckets.map((bucket) => (
          <div key={bucket.id} className="flex items-center justify-between">
            <span className="text-sm">{bucket.name}</span>
            <Switch
              checked={selectedBucketIds.has(bucket.id)}
              onCheckedChange={(checked) => handleToggleBucket(bucket.id, checked)}
              disabled={isLoading}
            />
          </div>
        ))}
      </div>
      <Button onClick={handleSave} disabled={isLoading} className="w-full">
        {isLoading ? "Saving..." : "Save Changes"}
      </Button>
    </div>
  )
}
