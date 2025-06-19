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
        
        const fetchResponse = await fetch("/api/user/get-plan-update-data?target=monthly")
        
        
        if (!fetchResponse.ok) {

          
          setStatus({
            loading: false,
            success: false,
            error: `Server error (Status: ${fetchResponse.status})`
          })
          return
        }

        const response = await fetchResponse.json()
        
        if (response.data === true && !response.error) {
          setStatus({
            loading: false,
            success: true,
            error: null
          })
        } else {
          setStatus({
            loading: false,
            success: false,
            error: response.error || 'Unknown error'
          })
        }
      } catch {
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
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
          <h1 className="mb-6 text-center text-2xl font-bold">
            Processing Payment
          </h1>
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-blue-300 bg-blue-100 dark:bg-blue-900">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-300 border-t-blue-600"></div>
            </div>
            <p className="text-muted-foreground mb-4">
              Please wait while we process your payment...
            </p>
          </div>
        </div>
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
            <p className="text-muted-foreground mb-4">
              Your payment has been processed successfully!
            </p>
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
 <PaymentFailed error={status.error || ""} />
  )
}
