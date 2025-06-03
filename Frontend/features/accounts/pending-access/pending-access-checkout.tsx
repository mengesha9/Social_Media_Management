"use client"

import { CreditCard, Loader2 } from "lucide-react"

import { toast } from "@/utils/toast"
// import { useBilling } from "@flowglad/nextjs"
import { Rocket } from "lucide-react"
import { useState } from "react"

export default function PendingAccessCheckout() {
  // const { catalog, createCheckoutSession } = useBilling()

  const [isLoading, setIsLoading] = useState(false)

  const handleCheckoutComplete = async () => {
    try {
      setIsLoading(true)
      const origin = window.location.origin

      // if (!createCheckoutSession) {
      //   toast({
      //     title: "Error",
      //     description: "Something went wrong. Please try again later.",
      //     variant: "destructive",
      //   })
      //   return
      // }

      // await createCheckoutSession({
      //   priceId: catalog.products[0].defaultPrice.id,
      //   successUrl: `${origin}/accounts/payment-success?checkout=success`,
      //   cancelUrl: `${origin}/accounts/pending-access?checkout=failed`,
      //   type: "product",
      //   quantity: 1,
      //   autoRedirect: true,
      // })
    } catch (error) {
      console.error("Error creating checkout session: ", error)
      toast({
        title: "Error",
        description: "Something went wrong. Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // if (!catalog) {
  return (
    <button
      type="button"
      disabled={true}
      className="group animate-content-up-2 bg-background col-span-2 flex cursor-pointer flex-col justify-between gap-4 rounded-md border p-4 text-left transition-all duration-100 hover:shadow-sm disabled:pointer-events-none disabled:opacity-50 sm:col-span-1"
    >
      <div className="flex flex-col gap-4">
        <div className="flex w-fit items-center justify-center gap-2 rounded-md border p-3">
          <Rocket className="stroke-[1.5]" />
        </div>
        <div className="flex flex-col gap-1">
          <h4 className="text-md font-semibold">Get Started Now</h4>
          <p className="text-muted-foreground text-sm">
            Complete your checkout process to get instant access to our platform
            and start optimizing your business today.
          </p>
        </div>
      </div>
      <div
        className={`text-muted-foreground group-hover:text-foreground flex items-center gap-2 group-hover:font-medium`}
      >
        <Loader2 className="h-5 w-5 animate-spin stroke-[1.5]" />
      </div>
    </button>
  )
  // }

  return (
    <button
      type="button"
      disabled={isLoading}
      onClick={handleCheckoutComplete}
      className="group animate-content-up-2 bg-background col-span-2 flex cursor-pointer flex-col justify-between gap-4 rounded-md border p-4 text-left transition-all duration-100 hover:shadow-sm disabled:pointer-events-none disabled:opacity-50 sm:col-span-1"
    >
      <div className="flex flex-col gap-4">
        <div className="flex w-fit items-center justify-center gap-2 rounded-md border p-3">
          <Rocket className="stroke-[1.5]" />
        </div>
        <div className="flex flex-col gap-1">
          <h4 className="text-md font-semibold">Get Started Now</h4>
          <p className="text-muted-foreground text-sm">
            Complete your checkout process to get instant access to our platform
            and start optimizing your business today.
          </p>
        </div>
      </div>
      <div
        className={`text-muted-foreground group-hover:text-foreground flex items-center gap-2 group-hover:font-medium`}
      >
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin stroke-[1.5]" />
        ) : (
          <CreditCard className="h-5 w-5 stroke-[1.5]" />
        )}
        <p className="text-sm">{isLoading ? "Processing..." : "Checkout"}</p>
      </div>
    </button>
  )
}
