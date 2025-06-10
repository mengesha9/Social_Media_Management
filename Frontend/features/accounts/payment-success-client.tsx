"use client"
import { CheckIcon } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import React, { useEffect, useState } from "react"
import Link from "next/link"
import { PaymentFailed } from "./payment-verification/payment-provider"

interface PaymentStatus {
  loading: boolean
  success: boolean | null
  error: string | null
}

export default function PaymentSuccessClient() {
  const router = useRouter()
  const [status, setStatus] = useState<PaymentStatus>({
    loading: true,
    success: null,
    error: null
  })

  useEffect(() => {
    const updatePaymentStatus = async () => {
      try {
        console.log("Attempting to fetch plan update data...")
        
        const fetchResponse = await fetch("/api/user/get-plan-update-data?target=monthly")
        
        console.log("Fetch response status:", fetchResponse.status)
        console.log("Fetch response ok:", fetchResponse.ok)
        
        if (!fetchResponse.ok) {
          console.log("HTTP request failed with status:", fetchResponse.status)
          const errorText = await fetchResponse.text()
          console.log("Error response body:", errorText)
          
          setStatus({
            loading: false,
            success: false,
            error: `Server error (Status: ${fetchResponse.status})`
          })
          return
        }

        const response = await fetchResponse.json()
        console.log("API response:", response)
        
        if (response.data === true && !response.error) {
          console.log("Plan update successful!")
          setStatus({
            loading: false,
            success: true,
            error: null
          })
        } else {
          console.log("Plan update was not successful, response:", response)
          setStatus({
            loading: false,
            success: false,
            error: response.error || 'Unknown error'
          })
        }
      } catch (error) {
        console.error("Network/Parse error:", error)
        setStatus({
          loading: false,
          success: false,
          error: "Network error occurred"
        })
      }
    }

    updatePaymentStatus()
  }, [])

  if (status.loading) {
    return (
      <div className="animate-fade-in bg-blue-50 text-blue-700 border-blue-200 flex items-center gap-3 rounded-lg border p-2">
        <div className="border-blue-200 bg-blue-100 rounded-md border p-1">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-300 border-t-blue-600"></div>
        </div>
        <p className="text-sm">
          Processing your payment...
        </p>
      </div>
    )
  }

  if (status.success) {


    setTimeout(() => {
      router.push("/dashboard/settings/subscription")
    }, 3000)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
          <h1 className="mb-6 text-center text-2xl font-bold">
            Payment Successful
          </h1>
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-green-300 bg-green-100 dark:bg-green-900">
              <CheckIcon className="h-6 w-6 text-green-600 dark:text-green-300" />
            </div>
            <Link
              className={`${buttonVariants({ variant: "primary" })} mt-4 w-full`}
              href="/dashboard/settings/subscription"
            >
              Back 
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
 <PaymentFailed error={status.error || undefined} />
  )
}
