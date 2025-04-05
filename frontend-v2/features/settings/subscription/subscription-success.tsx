"use client"

import { PAYMENT_SUCCESS_STATUS_URL } from "@/constants/api"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function SubscriptionSuccess({ plan }: { plan: string }) {
  const router = useRouter()
  const { toast } = useToast()

  useEffect(() => {
    // ever 2 seconds, we check if the plan has been updated
    const checkPlan = async () => {
      const passedPlan = plan === "basic" ? "hourly" : "monthly"
      const res = await fetch(PAYMENT_SUCCESS_STATUS_URL(passedPlan))
      if (res.status !== 200 && res.status !== 201) {
        toast({
          title: "Couldn't fetch payment status",
          description: "Please try again",
        })
      }
      if (res.status === 201) {
        router.push("/dashboard/settings?tab=subscription")
      }
    }
    checkPlan()
    const interval = setInterval(checkPlan, 2000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="p-12">
      This is where the loading screen will be, the functionality works, just
      needs pretty ui
    </div>
  )
}
