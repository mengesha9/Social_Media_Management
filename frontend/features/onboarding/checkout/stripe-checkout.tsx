"use client"

import { Loader2 } from "lucide-react"
import { toast } from "@/utils/toast"
import { Rocket } from "lucide-react"
import { useState } from "react"
import { createMonthlyCheckout } from "@/mutations/stripe/stripe-client"
import HoverArrow from "@/components/custom/hover-arrow"

export default function StripeCheckout() {
  const [isLoading, setIsLoading] = useState(false)

  const handleStripeCheckout = async () => {
    try {
      setIsLoading(true)
      const res = await createMonthlyCheckout()
      console.log(res)
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to checkout",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <button
      type="button"
      disabled={isLoading}
      onClick={handleStripeCheckout}
      className="group bg-background hover:bg-accent/50 col-span-2 flex cursor-pointer flex-col justify-between gap-4 rounded-md border p-4 text-left transition-all duration-100 hover:shadow-sm disabled:pointer-events-none disabled:opacity-50 sm:col-span-1"
    >
      <div className="flex flex-col gap-4">
        <div className="flex w-fit items-center justify-center gap-2 rounded-md border p-3">
          <Rocket className="stroke-[1.5]" />
        </div>
        <div className="flex flex-col gap-1">
          <h4 className="text-md font-semibold">Get Started Now</h4>
          <p className="text-muted-foreground text-sm">
            Complete your checkout process to get instant access to our platform
            and start growing your business online today.
          </p>
        </div>
      </div>
      <div
        className={`text-muted-foreground group-hover:text-foreground flex items-center gap-2 transition-colors duration-100`}
      >
        <p className="text-sm">
          {isLoading ? "Processing..." : "Checkout Now"}
        </p>
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin stroke-[1.5]" />
        ) : (
          <HoverArrow />
        )}
      </div>
    </button>
  )
}
