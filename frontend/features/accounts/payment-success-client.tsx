"use client"

import { CheckCircle2Icon, Loader2Icon, XCircleIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"
import { trackSubscriptionStarted } from "@/lib/posthog-events"

export default function PaymentSuccessClient() {
  const router = useRouter()
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  )
  const updateCounterRef = useRef(0)

  useEffect(() => {
    const checkPaymentSuccess = async () => {
      try {
        // Check if user now has a paid plan using existing API route
        const response = await fetch("/api/user/get-plan-data")
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const { data: user, error } = await response.json()
        
        if (error || !user) {
          throw new Error("User data not found")
        }

        // Success: User has any paid plan (standard, pro, or trial)
        if (user.plan !== "free") {
          setStatus("success")
          
          // Track successful subscription based on actual plan
          const planType = user.billingInterval || "monthly"
          const priceId = `price_${user.plan}_${planType}`
          trackSubscriptionStarted(planType, priceId)
          
          setTimeout(() => {
            router.push("/dashboard/settings/subscription")
          }, 2000)
          return
        }

        // Still processing: User is still on free plan
        if (updateCounterRef.current >= 8) { // Reduced from 10 to 8 (16 seconds max)
          setStatus("error")
          setTimeout(() => {
            router.push("/dashboard/settings/subscription?error=timeout")
          }, 2000)
          return
        }

        // Continue polling every 2 seconds
        setTimeout(() => {
          updateCounterRef.current = updateCounterRef.current + 1
          checkPaymentSuccess()
        }, 2000)

      } catch (error) {
        console.log("Error checking payment status:", error)
        setStatus("error")
        setTimeout(() => {
          router.push("/dashboard/settings/subscription?error=network")
        }, 2000)
      }
    }

    checkPaymentSuccess()
  }, [router])

  return (
    <div className="flex min-h-[200px] items-center justify-center">
      <div className="flex flex-col items-center space-y-4">
        <div
          className={`${status === "loading" ? "bg-accent" : ""} ${status === "success" ? "border-success-border bg-success-background text-success-foreground" : ""} ${status === "error" ? "border-destructive-border bg-destructive-background text-destructive-foreground" : ""} rounded border p-4 transition-colors duration-200`}
        >
          {status === "loading" ? (
            <Loader2Icon className="h-8 w-8 animate-spin" />
          ) : null}
          {status === "success" ? (
            <CheckCircle2Icon className="h-8 w-8" />
          ) : null}
          {status === "error" ? <XCircleIcon className="h-8 w-8" /> : null}
        </div>
        <div className="text-center space-y-2">
          <h3 className="text-lg font-medium">
            {status === "loading" && "Processing your payment..."}
            {status === "success" && "Payment successful!"}
            {status === "error" && "Taking longer than expected"}
          </h3>
          <p className="text-muted-foreground text-sm">
            {status === "loading" && "Please wait while we confirm your subscription upgrade"}
            {status === "success" && "Redirecting you to your subscription settings..."}
            {status === "error" && "Your payment may have succeeded. Redirecting to check your subscription status..."}
          </p>
        </div>
      </div>
    </div>
  )
}
