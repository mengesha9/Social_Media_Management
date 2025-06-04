"use client"
import { toast } from "@/utils/toast"
import { CheckCircleIcon } from "@heroicons/react/24/outline"
import { Loader2, TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import React, { useEffect, useState } from "react"

export default function PaymentSuccessClient() {
  const router = useRouter()
  const [successState, setSuccessState] = useState<
    "loading" | "success" | "error"
  >("success")
  useEffect(() => {
    let timer: NodeJS.Timeout
    const getPlan = async () => {
      const res = await fetch("/api/user/get-plan-update-data?target=monthly")
      if (!res.ok) {
        console.error("Failed to get plan")
        toast({
          title: "Failed update subscription",
          description: "Redirecting you now",
          variant: "destructive",
        })
        setSuccessState("error")
        setTimeout(() => {
          router.push("/accounts/pending-access?error=update_failed")
        }, 2000)
      }
      const { data, error } = await res.json()
      if (error) {
        console.error(error)
        toast({
          title: "Failed update subscription",
          description: "Redirecting you now",
          variant: "destructive",
        })
        setSuccessState("error")
        setTimeout(() => {
          router.push("/accounts/pending-access?error=update_failed")
        }, 2000)
      }
      if (data === true) {
        setSuccessState("success")
        setTimeout(() => {
          router.push("/onboarding/research")
        }, 2000)
      } else {
        timer = setTimeout(getPlan, 3000)
      }
    }
    timer = setTimeout(getPlan, 3000)

    return () => clearTimeout(timer)
  }, [])

  if (successState === "loading") {
    return <Loader2 className="h-5 w-5 animate-spin" />
  }

  if (successState === "success") {
    return (
      <div className="animate-fade-in bg-success-background/35 text-success-foreground border-success-border flex items-center gap-3 rounded-lg border p-2">
        <div className="border-success-border bg-success-background rounded-md border p-1">
          <CheckCircleIcon className="h-6 w-6" />
        </div>
        <p className="text-sm">
          Your account has been activated! Redirecting you to the curation now.
        </p>
      </div>
    )
  }

  if (successState === "error") {
    return (
      <div className="animate-fade-in bg-destructive-background/35 text-destructive-foreground border-destructive-border flex items-center gap-3 rounded-lg border p-2">
        <div className="border-destructive-border bg-destructive-background rounded-md border p-1">
          <TriangleAlertIcon className="h-6 w-6" />
        </div>
        <p className="text-sm">
          Something went wrong. We are now redirecting you back to checkout.
        </p>
      </div>
    )
  }
}
