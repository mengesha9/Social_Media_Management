import SignoutButton from "@/components/custom/sign-out-button"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React from "react"
import "@/styles/auth-styles.css"
import StripeCheckout from "@/features/onboarding/checkout/stripe-checkout"
import { Phone } from "lucide-react"
import HoverArrow from "@/components/custom/hover-arrow"

export default function page() {
  return (
    <div className="relative mx-auto flex min-h-screen max-w-screen-xl flex-col overflow-hidden px-4 py-6">
      <nav className="flex items-center justify-between">
        <div className={`flex flex-col`}>
          <Link href="/">
            <SquibIcon className="w-25" />
          </Link>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <SignoutButton />
        </div>
      </nav>
      <div className="mt-24 flex flex-col items-center gap-2">
        <h3 className="text-center text-2xl font-semibold">
          Welcome to Persona by Squib!
        </h3>
        <p className="text-muted-foreground max-w-[320px] text-center text-base">
          Checkout now to get instant access to our platform or schedule a demo.
        </p>
      </div>

      <div className="mx-auto mt-24 grid w-full max-w-screen-lg grid-cols-2 gap-4">
        <Link
          href="/onboarding/checkout/demo"
          className="group bg-background hover:bg-accent/50 col-span-2 flex cursor-pointer flex-col justify-between gap-4 rounded-md border p-4 text-left transition-all duration-100 hover:shadow-sm sm:col-span-1"
        >
          <div className="flex flex-col gap-4">
            <div className="flex w-fit items-center justify-center gap-2 rounded-md border p-3">
              <Phone className="stroke-[1.5]" />
            </div>
            <div className="flex flex-col gap-1">
              <h4 className="text-md font-semibold">Book a Demo</h4>
              <p className="text-muted-foreground text-sm">
                Schedule a demo with our team to explore how Persona can grow
                your brand on social media and save you hours every week.
              </p>
            </div>
          </div>
          <div className="text-muted-foreground group-hover:text-foreground flex cursor-pointer items-center gap-2 transition-colors duration-100">
            <p className="text-sm">Book Call</p>
            <HoverArrow />
          </div>
        </Link>
        <StripeCheckout />
      </div>

      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}
