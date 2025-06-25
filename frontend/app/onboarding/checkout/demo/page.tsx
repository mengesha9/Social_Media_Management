import SignoutButton from "@/components/custom/sign-out-button"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React from "react"
import "@/styles/auth-styles.css"
import DemoAppointment from "@/features/accounts/pending-access-sections/demo-appointment"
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
          Schedule a demo with our team to explore our platform.
        </p>
      </div>

      <div className="mx-auto w-full max-w-screen-lg">
        <Link
          href="/onboarding/checkout"
          className="group text-muted-foreground hover:text-foreground flex w-fit items-center gap-2 py-2 transition-colors duration-100"
        >
          <HoverArrow className="rotate-180" />
          Back to checkout
        </Link>
      </div>
      <div className="mx-auto w-full max-w-screen-xl">
        <DemoAppointment />
      </div>

      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}
