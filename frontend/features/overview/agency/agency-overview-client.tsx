"use client"

import { getBucketAgents } from "@/fetches/agency/getBucketAgents"
import { UserBuckets } from "@/fetches/user/getUserBuckets"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { useEffect, useState } from "react"
import OverviewAgentListClient from "../overview-agent-list-client"
import AgencyOverviewDataView from "./agency-overview-data-view"

interface AgencyOverviewClientProps {
  buckets: UserBuckets
  user: UserInfo<{ withAgents: true; withCredentials: true; withAgencyRole: true }>
  initialBucketIndex?: number
  onBucketSelect?: (index: number) => void
}

export default function AgencyOverviewClient({
  buckets,
  user,
  initialBucketIndex = 0,
  onBucketSelect,
}: AgencyOverviewClientProps) {
  const [selectedBucketIndex, setSelectedBucketIndex] = useState(initialBucketIndex)
  const [bucketAgents, setBucketAgents] = useState<AgentInfo<{ withCredentials: true }>[]>([])
  const [isLoadingAgents, setIsLoadingAgents] = useState(true)

  const handleBucketChange = (newIndex: number) => {
    setSelectedBucketIndex(newIndex)
    onBucketSelect?.(newIndex)
  }
  const selectedBucket = buckets[selectedBucketIndex]

  useEffect(() => {
    async function fetchAgents() {
      if (!selectedBucket) {
        setIsLoadingAgents(false)
        return
      }

      setIsLoadingAgents(true)
      try {
        const { data, error } = await getBucketAgents(selectedBucket.id)
        if (!error && data) {
          setBucketAgents(data as AgentInfo<{ withCredentials: true }>[])
        } else {
          setBucketAgents([])
        }
      } catch (error) {
        console.error("Error fetching bucket agents:", error)
        setBucketAgents([])
      } finally {
        setIsLoadingAgents(false)
      }
    }

    fetchAgents()
  }, [selectedBucket?.id])

  if (!selectedBucket) {
    return (
      <div className="bg-card flex flex-col rounded-lg border p-3 md:p-4">
        <p className="text-muted-foreground">No buckets available</p>
      </div>
    )
  }

  const userWithBucketAgents = {
    ...user,
    agents: bucketAgents,
  } as UserInfo<{ withAgents: true; withCredentials: true }>

  return (
    <div className="space-y-6">
      <AgencyOverviewDataView
        bucket={selectedBucket}
        onBucketChange={handleBucketChange}
        currentBucketIndex={selectedBucketIndex}
        totalBuckets={buckets.length}
        user={user}
      />
      <div className="bg-card flex flex-col rounded-lg border">
        <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
          {isLoadingAgents && bucketAgents.length === 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="bg-muted h-6 w-40 animate-pulse rounded" />
                <div className="bg-muted h-9 w-24 animate-pulse rounded" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="bg-card animate-pulse rounded-lg border p-4">
                    <div className="mb-3 flex items-center gap-3">
                      <div className="bg-muted h-12 w-12 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <div className="bg-muted h-4 w-24 rounded" />
                        <div className="bg-muted h-3 w-16 rounded" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="bg-muted h-3 w-full rounded" />
                      <div className="bg-muted h-3 w-3/4 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <OverviewAgentListClient
              user={userWithBucketAgents}
              title={`${selectedBucket.name || "Untitled Bucket"} Agents`}
            />
          )}
        </div>
      </div>
    </div>
  )
}
