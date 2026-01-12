"use client"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { OrganizationSettingsResult } from "@/fetches/organization/getOrganizationSettings"
import approveJoinRequest from "@/mutations/agency/approveJoinRequest"
import rejectJoinRequest from "@/mutations/agency/rejectJoinRequest"
import { CheckCircleIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

export default function JoinReqClient({
  request,
  removeRequest,
  acceptRequest,
}: {
  request: OrganizationSettingsResult["requests"][number]
  removeRequest: () => void
  acceptRequest: (user: OrganizationSettingsResult["members"][number]) => void
}) {
  const [isLoading, setIsLoading] = useState<null | "approve" | "reject">(null)
  const handleApprove = async () => {
    setIsLoading("approve")
    const { data: userInfo, error } = await approveJoinRequest(request.id)
    setIsLoading(null)
    if (error || !userInfo) {
      toast.error("Failed to approve request")
      return
    }
    acceptRequest(userInfo)
  }
  const handleReject = async () => {
    setIsLoading("reject")
    const { error } = await rejectJoinRequest(request.id)
    setIsLoading(null)
    if (error) {
      toast.error("Failed to reject request")
      return
    }
    removeRequest()
  }

  const user = request.user
  const displayName = user?.fullName || "Unknown User"
  const displayEmail = user?.email || "No email"
  const userId = request.userId

  return (
    <div key={request.id} className="flex items-center justify-between">
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-2">
            <div className="bg-muted flex h-10 w-10 items-center justify-center rounded-full">
              <span className="text-muted-foreground text-sm font-medium">
                {displayName
                  .split(" ")
                  .map((n) => n.charAt(0).toUpperCase())
                  .slice(0, 2)
                  .join("")}
              </span>
            </div>
            <div className="flex flex-col items-start">
              <span className="text-sm font-medium">{displayName}</span>
              <span className="text-muted-foreground text-xs">{displayEmail}</span>
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p className="font-mono text-xs">User ID: {userId}</p>
        </TooltipContent>
      </Tooltip>
      <div className="flex gap-2">
        <Button
          variant="outline"
          onClick={handleApprove}
          loading={isLoading === "approve"}
          disabled={!!isLoading}
        >
          <CheckCircleIcon />
          Approve
        </Button>
        <Button
          variant="outline"
          onClick={handleReject}
          loading={isLoading === "reject"}
          disabled={!!isLoading}
        >
          <XIcon />
          Reject
        </Button>
      </div>
    </div>
  )
}
