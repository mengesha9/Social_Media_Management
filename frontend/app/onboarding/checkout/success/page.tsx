import SignoutButton from "@/components/custom/sign-out-button"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React from "react"
import "@/styles/auth-styles.css"
import PaymentSuccessClient from "@/features/accounts/payment-success-client"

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
          Payment successful!
        </h3>
        <p className="text-muted-foreground max-w-[320px] text-center text-base">
          We are upgrading your account right now, this shouldn&apos;t take
          long.
        </p>
      </div>

      <div className="max-w-screen-xs mx-auto mt-12 flex w-full justify-center">
        <PaymentSuccessClient />
      </div>

      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}
