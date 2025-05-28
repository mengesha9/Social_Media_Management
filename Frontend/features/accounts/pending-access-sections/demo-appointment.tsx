import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"
import Cal, { getCalApi } from "@calcom/embed-react"
import { useBilling } from "@flowglad/nextjs"
import { useEffect } from "react"

export default function DemoAppointment() {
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

  return (
    <div className="flex w-fit flex-col gap-4">
      <div className="z-50 mx-auto flex w-fit justify-end px-4">
        <Button
          onClick={handleCheckoutComplete}
          className="w-fit"
          variant="outline"
        >
          Checkout Now
        </Button>
      </div>
      <div className="w-screen px-4">
        <div className="mx-auto mt-4 flex w-full flex-col gap-4 rounded-md border border-gray-200 bg-white md:w-4/5 lg:w-2/3">
          <Cal
            namespace="demo"
            calLink="team/squib/demo"
            style={{
              width: "100%",
              minHeight: "600px",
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
