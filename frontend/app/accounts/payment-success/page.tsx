import type { Metadata } from "next"
import PaymentSuccessClient from "@/features/accounts/payment-success-client"
import { CheckCircle } from "lucide-react"
import React from "react"
import styles from "@/styles/auth-styles.module.css"
import Logo from "@/components/interface/logo"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
}

export default function page() {
  return (
    <>
      <div
        className={`${styles.authGradientGrid} absolute top-0 left-0 z-0 h-screen w-screen`}
      />
      <div className="relative z-10 mx-auto max-w-screen-xl px-4 pt-6">
        <Logo href="/" size="sm" />
        <div className="mx-auto flex w-full max-w-xl flex-col items-center justify-center pt-40">
          <div className="bg-background flex w-full flex-col items-center gap-4 rounded-md border p-2 sm:p-4">
            <div className="flex w-fit items-center justify-center gap-2 rounded-md border p-3">
              <CheckCircle className="h-5 w-5 stroke-[1.5]" />
            </div>
            <div className="flex flex-col items-center gap-1">
              <h4 className="text-md font-semibold">Payment Successful</h4>
              <p className="text-muted-foreground text-center text-sm">
                Thank you for your purchase! Your account has been activated and
                you&apos;ll be redirected to the curation process shortly.
              </p>
              <div className="pt-3 sm:py-3">
                <PaymentSuccessClient />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
