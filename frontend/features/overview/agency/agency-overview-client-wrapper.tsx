"use client"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { UserBuckets } from "@/fetches/user/getUserBuckets"
import { UserInfo } from "@/types/user"
import { InfoIcon } from "lucide-react"
import { useState } from "react"
import ActivateBucket from "./activate-bucket"
import AddBucketButton from "./add-bucket-button"
import AgencyOverviewClient from "./agency-overview-client"

interface AgencyOverviewClientWrapperProps {
  buckets: UserBuckets
  user: UserInfo<{
    withAgents: true
    withCredentials: true
    withOrganization: true
    withAgencyRole: true
  }>
  initialBucketIndex?: number
  isOrgAdmin?: boolean
  unusedBuckets?: number
}

export default function AgencyOverviewClientWrapper({
  buckets,
  user,
  initialBucketIndex = 0,
  isOrgAdmin = false,
  unusedBuckets = 0,
}: AgencyOverviewClientWrapperProps) {
  const [selectedBucketIndex, setSelectedBucketIndex] = useState(initialBucketIndex)

  const handleBucketSelect = (index: number) => {
    setSelectedBucketIndex(index)
  }

  return (
    <div className="space-y-6">
      {/* Temporarily commented out - Buckets grid section */}
      {/* <div className="bg-background-elevated flex flex-col rounded-lg border p-3 md:p-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <h2 className="font-display text-xl font-medium">Buckets</h2>
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="size-4" />
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  Buckets represent client workspaces. Each bucket can contain multiple agents for a
                  single client.
                </p>
              </TooltipContent>
            </Tooltip>
          </span>
          {isOrgAdmin && <AddBucketButton />}
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {buckets.map((bucket, index) => (
            <AgencyBucketClickable
              key={bucket.id}
              bucket={bucket}
              user={user}
              isSelected={index === selectedBucketIndex}
              onClick={() => handleBucketSelect(index)}
            />
          ))}
          {isOrgAdmin &&
            Array.from({ length: unusedBuckets }).map((_, index) => (
              <ActivateBucket key={`${index}-available-bucket`} />
            ))}
        </div>
      </div> */}

      {/* Header with Add New Bucket and Activate Bucket buttons */}
      {isOrgAdmin && (
        <div className="bg-background-elevated flex flex-col rounded-lg border p-3 md:p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <h2 className="font-display text-xl font-medium">Buckets</h2>
              <Tooltip>
                <TooltipTrigger>
                  <InfoIcon className="size-4" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    Buckets represent client workspaces. Each bucket can contain multiple agents for
                    a single client.
                  </p>
                </TooltipContent>
              </Tooltip>
            </span>
            <div className="flex items-center gap-2">
              {unusedBuckets > 0 &&
                Array.from({ length: unusedBuckets }).map((_, index) => (
                  <ActivateBucket key={`${index}-available-bucket`} />
                ))}
              <AddBucketButton />
            </div>
          </div>
        </div>
      )}

      {buckets.length > 0 && (
        <AgencyOverviewClient
          buckets={buckets}
          user={user}
          initialBucketIndex={selectedBucketIndex}
          onBucketSelect={handleBucketSelect}
        />
      )}
    </div>
  )
}
