"use client";

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import CheckoutForm from "@/components/custom/stripe-billing"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function PayPage() {
  const router = useRouter()
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Call create-subscription API to get clientSecret
    const createPaymentIntent = async () => {
      try {
        const response = await fetch("/api/stripe/create-subscription", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            planType: "pro",  // This page is for Pro plan ($500/month)
            billingInterval: "monthly"
          }),
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.error || "Failed to create payment intent")
        }

        setClientSecret(data.clientSecret)
      } catch (err) {
        console.error("Payment setup failed:", err)
        setError(err instanceof Error ? err.message : "Unknown error occurred")
      } finally {
        setLoading(false)
      }
    }

    createPaymentIntent()
  }, [])

  if (loading) {
    return (
      <div className="flex flex-grow flex-col gap-3">
        <div className="flex flex-col mb-6">
          <h2 className="text-2xl font-medium">Upgrade to Pro Plan</h2>
          <p className="text-muted-foreground text-sm">
            Setting up your payment...
          </p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-center p-8">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading payment form...</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-grow flex-col gap-3">
        <div className="flex flex-col mb-6">
          <h2 className="text-2xl font-medium">Payment Error</h2>
          <p className="text-muted-foreground text-sm">
            There was an issue setting up your payment
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-red-600">Error</CardTitle>
            <CardDescription>
              {error}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => router.push("/dashboard/settings/subscription")}
              variant="outline"
              className="w-full"
            >
              Back to Subscription
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!clientSecret) {
    return (
      <div className="flex flex-grow flex-col gap-3">
        <div className="flex flex-col mb-6">
          <h2 className="text-2xl font-medium">Payment Setup Issue</h2>
          <p className="text-muted-foreground text-sm">
            Unable to initialize payment form
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <div className="flex flex-col mb-6">
        <h2 className="text-2xl font-medium">Upgrade to Monthly Plan</h2>
        <p className="text-muted-foreground text-sm">
          Complete your payment to upgrade your subscription
        </p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Pro Plan - Monthly</CardTitle>
          <CardDescription>
            $500.00 / month - Get 10 agents and premium features
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CheckoutForm clientSecret={clientSecret} />
        </CardContent>
      </Card>

      <div className="mt-4">
        <Button 
          onClick={() => router.push("/dashboard/settings/subscription")}
          variant="ghost"
          className="w-full"
        >
          Cancel and return to subscription
        </Button>
      </div>
    </div>
  )
}