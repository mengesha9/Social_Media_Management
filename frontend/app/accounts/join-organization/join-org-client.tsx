"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import requestWithOrganizationJoinCode from "@/mutations/agency/requestWithOrganizationJoinCode"
import { scrambleJoinCode } from "@/utils/joinCodes"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

export default function JoinOrgClient({ code }: { code?: string }) {
  const [currentCode, setCurrentCode] = useState<string | undefined>(code)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleJoin = async () => {
    if (!currentCode) return
    setIsLoading(true)
    const { error } = await requestWithOrganizationJoinCode(scrambleJoinCode(currentCode))
    setIsLoading(false)
    if (error) {
      toast.error(error)
      return
    }
    toast.success("Request to join organization sent")
    router.push(`/dashboard/overview`)
  }

  if (code) {
    return (
      <Button onClick={handleJoin} loading={isLoading}>
        Request to Join
      </Button>
    )
  } else {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 pt-24">
        <Input type="text" value={currentCode} onChange={(e) => setCurrentCode(e.target.value)} />
        <Button onClick={handleJoin} loading={isLoading}>
          Join Organization
        </Button>
      </div>
    )
  }
}
