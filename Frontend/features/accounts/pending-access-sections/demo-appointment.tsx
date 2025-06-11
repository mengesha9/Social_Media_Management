"use client"

import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import Cal, { getCalApi } from "@calcom/embed-react"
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
      // TODO: Implement checkout functionality
      toast({
        title: "Checkout",
        description: "Checkout functionality will be implemented here.",
        variant: "default",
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
