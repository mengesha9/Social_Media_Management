"use client"

import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"
import { useBilling } from "@flowglad/nextjs"
import {
  ArrowLeft,
  CreditCard,
  ExternalLink,
  Phone,
  Rocket,
} from "lucide-react"
import { useState } from "react"
import DemoAppointment from "./demo-appointment"

export default function MainPage() {
  const { catalog, createCheckoutSession } = useBilling()
  const [displayDemo, setDisplayDemo] = useState(false)

  const handleBookDemo = () => {
    setDisplayDemo(true)
  }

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
        successUrl: `${origin}/accounts/payment-success?checkout=success`,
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

  const header = (
    <div className="mx-auto flex max-w-[320px] flex-col items-center gap-2">
      <h3 className="text-2xl font-semibold">Pending Access</h3>
      <p className="text-center text-base text-gray-500">
        Welcome to HeySquib! Your account has been created and is awaiting
        approval.
      </p>
    </div>
  )

  let content = null

  if (displayDemo) {
    content = (
      <div className="flex h-fit flex-col">
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDisplayDemo(false)}
            className="w-fit"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Main Page
          </Button>
        </div>
        <DemoAppointment />
      </div>
    )
  } else {
    content = (
      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4 px-4">
        <button
          type="button"
          onClick={handleBookDemo}
          className="group col-span-2 flex cursor-pointer flex-col justify-between gap-4 rounded-md border border-gray-200 bg-white p-4 text-left transition-all duration-300 hover:shadow-sm sm:col-span-1"
        >
          <div className="flex flex-col gap-4">
            <div className="flex w-fit items-center justify-center gap-2 rounded-md border border-gray-200 p-3">
              <Phone className="stroke-[1.5]" />
            </div>
            <div className="flex flex-col gap-1">
              <h4 className="text-md font-semibold">Book a Demo</h4>
              <p className="text-sm text-gray-500">
                Schedule a demo with our team to explore how our platform can
                transform your business workflow and boost productivity.
              </p>
            </div>
          </div>
          <div className="flex cursor-pointer items-center gap-2 text-gray-600 group-hover:font-medium group-hover:text-gray-900">
            <ExternalLink className="mb-[2px] h-5 w-5 stroke-[1.5]" />
            <p className="text-sm">Book Call</p>
          </div>
        </button>
        <button
          type="button"
          onClick={handleCheckoutComplete}
          className="group col-span-2 flex cursor-pointer flex-col justify-between gap-4 rounded-md border border-gray-200 bg-white p-4 text-left transition-all duration-300 hover:shadow-sm sm:col-span-1"
        >
          <div className="flex flex-col gap-4">
            <div className="flex w-fit items-center justify-center gap-2 rounded-md border border-gray-200 p-3">
              <Rocket className="stroke-[1.5]" />
            </div>
            <div className="flex flex-col gap-1">
              <h4 className="text-md font-semibold">Get Started Now</h4>
              <p className="text-sm text-gray-500">
                Complete your checkout process to get instant access to our
                platform and start optimizing your business today.
              </p>
            </div>
          </div>
          <div className="flex cursor-pointer items-center gap-2 text-gray-600 group-hover:font-medium group-hover:text-gray-900">
            <CreditCard className="h-5 w-5 stroke-[1.5]" />
            <p className="text-sm">Checkout</p>
          </div>
        </button>
      </div>
    )
  }

  return (
    <>
      {header}
      {content}
    </>
  )
}
