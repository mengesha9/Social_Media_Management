"use client"

import { PAYMENT_SUCCESS_STATUS_URL } from "@/constants/api"
import { useToast } from "@/hooks/use-toast"
import { CheckIcon } from "lucide-react"
import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

export default function SubscriptionSuccess({
  plan,
}: {
  plan: "free" | "basic" | "growth"
}) {
  const router = useRouter()
  const { toast } = useToast()

  const [isUpdated, setIsUpdated] = useState(false)

  useEffect(() => {
    // ever 2 seconds, we check if the plan has been updated
    const checkPlan = async () => {
      const res = await fetch(PAYMENT_SUCCESS_STATUS_URL(plan))
      if (res.status !== 200 && res.status !== 201) {
        toast({
          title: "Couldn't fetch payment status",
          description: "Please try again",
        })
      }
      if (res.status === 201) {
        setIsUpdated(true)
        setTimeout(() => {
          router.push("/dashboard/settings?tab=subscription")
        }, 2000)
      }
    }
    checkPlan()
    const interval = setInterval(checkPlan, 2000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-12">
      <div className="bg-card-background flex max-w-111.5 flex-col items-center justify-center gap-4 rounded-lg border p-6 py-10">
        <h1 className="mb-4 text-2xl font-semibold">Updating subscription</h1>
        <div
          className={`flex items-center justify-center rounded-full border p-2 transition-colors duration-300 ${isUpdated ? "bg-success-background border-success-border text-success" : "bg-muted border-border text-muted-foreground"}`}
        >
          {isUpdated ? (
            <CheckIcon className="animate-fade-in h-6 w-6" />
          ) : (
            <Loader2 className="h-6 w-6 animate-spin" />
          )}
        </div>
        {isUpdated ? (
          <p className="text-muted-foreground animate-fade-in text-center text-sm">
            Your subscription has been updated successfully! Redirecting you
            now...
          </p>
        ) : (
          <p className="text-muted-foreground text-center text-sm">
            Hang tight while we upgrade your account to the {plan} plan.
          </p>
        )}
      </div>
    </div>
  )
}
