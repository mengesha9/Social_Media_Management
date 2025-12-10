"use client"

import { Button } from "@/components/ui/button"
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
  return (
    <div key={request.id} className="flex items-center justify-between">
      {/* TODO: fix drizzle relations here so we can use the fullName and email */}
      <div>{request.userId}</div>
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
