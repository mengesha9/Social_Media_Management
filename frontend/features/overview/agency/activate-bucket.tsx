"use client"

import { activateAgentBucket } from "@/mutations/agency/activateAgentBucket"
import { toast } from "@/utils/toast"
import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

export default function ActivateBucket() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const handleActivate = async () => {
    if (isLoading) return
    setIsLoading(true)
    const { data, error } = await activateAgentBucket()
    setIsLoading(false)
    if (error || !data) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
      return
    }
    toast({
      title: "Success",
      description: "Bucket activated",
      variant: "success",
    })
    router.push(`/dashboard/organization/clients/${data}`)
  }
  return (
    <button
      className={`hover:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 transition-colors ${isLoading ? "pointer-events-none opacity-50" : ""}`}
      onClick={handleActivate}
      disabled={isLoading}
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Activating...</span>
        </>
      ) : (
        <span>Activate Bucket</span>
      )}
    </button>
  )
}
