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
      // use cal("on", ...) to eventually save to db to not let users book multiple times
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
      <div className="w-screen px-0 md:px-4">
        <div className={`mx-auto`}>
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
