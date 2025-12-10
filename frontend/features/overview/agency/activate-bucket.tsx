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
    <div
      className={`hover:border-primary flex cursor-pointer flex-col items-center justify-center rounded-lg border p-3 md:p-4 ${isLoading ? "pointer-events-none" : ""}`}
      onClick={handleActivate}
    >
      {isLoading ? (
        <Loader2 className="size-8 animate-spin" />
      ) : (
        <>
          <h3 className="font-display text-lg font-medium">Available Bucket</h3>
          <p>Click to activate</p>
        </>
      )}
    </div>
  )
}
