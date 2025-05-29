"use client"

import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import Cal, { getCalApi } from "@calcom/embed-react"
import { useBilling } from "@flowglad/nextjs"
import { useEffect } from "react"

type Size = "xs" | "sm" | "md" | "lg"

export default function DemoAppointment({
  displayCheckout = false,
  calLink = "team/squib/demo",
  size = "md", // md is the current default size
  className,
  style,
}: {
  displayCheckout?: boolean
  calLink?: string
  size?: Size
  className?: string
  style?: React.CSSProperties
}) {
  const { catalog, createCheckoutSession } = useBilling()

  useEffect(() => {
    ;(async function () {
      const cal = await getCalApi({ namespace: "demo" })
      cal("ui", {
        hideEventTypeDetails: false,
        layout: "month_view",
        theme: "light",
        styles: {
          branding: {
            brandColor: "#000000",
          },
        },
      })
    })()
  }, [])

  const handleCheckoutComplete = async () => {
    try {
      const origin = window.location.origin

      console.log("catalog: ", catalog)

      if (!createCheckoutSession) {
        toast({
          title: "Error",
          description: "Something went wrong. Please try again later.",
          variant: "destructive",
        })
        return
      }

      await createCheckoutSession({
        priceId: catalog.products[0].defaultPrice.id,
        successUrl: `${origin}/accounts/pending-access?checkout=success`,
        cancelUrl: `${origin}/accounts/pending-access?checkout=failed`,
        type: "product",
        quantity: 1,
        autoRedirect: true,
      })
    } catch (error) {
      console.error("Error creating checkout session: ", error)
      toast({
        title: "Error",
        description: "Something went wrong. Please try again later.",
        variant: "destructive",
      })
    }
  }

  const sizeClasses = {
    xs: "md:w-1/2 lg:w-1/3",
    sm: "md:w-2/3 lg:w-1/2",
    md: "md:w-4/5 lg:w-2/3",
    lg: "md:w-11/12 lg:w-4/5",
  }

  return (
    <div className={cn("flex w-fit flex-col gap-4", className)}>
      <div className="z-50 mx-auto flex w-fit justify-end px-4">
        {displayCheckout && (
          <Button
            onClick={handleCheckoutComplete}
            className="w-fit"
            variant="outline"
          >
            Checkout Now
          </Button>
        )}
      </div>
      <div className="w-screen px-4">
        <div
          className={`mx-auto mt-4 flex w-full flex-col gap-4 rounded-md border border-gray-200 bg-white ${sizeClasses[size]}`}
        >
          <Cal
            namespace="demo"
            calLink={calLink}
            style={{
              width: "100%",
              minHeight: "600px",
              ...style,
            }}
            config={{
              layout: "month_view",
            }}
          />
        </div>
      </div>
    </div>
  )
}
