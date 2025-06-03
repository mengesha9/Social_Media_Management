import PaymentSuccessClient from "@/features/accounts/payment-success-client"
import { flowgladServer } from "@/flowglad"
import { createClient } from "@/lib/supabase/server"
import { updateUserPendingAccess } from "@/mutations/admin/collections/updateUserPendingAccess"
import { CheckCircle, Loader2 } from "lucide-react"
import React, { Suspense } from "react"
import styles from "@/styles/auth-styles.module.css"
import Logo from "@/components/interface/logo"

export default async function page() {
  return (
    <>
      <div
        className={`${styles.authGradientGrid} absolute top-0 left-0 z-0 h-screen w-screen`}
      />
      <div className="relative z-10 mx-auto max-w-screen-xl px-4 pt-6">
        <Logo href="/" size="sm" />
        <div className="mx-auto flex w-full max-w-xl flex-col items-center justify-center pt-40">
          <Suspense fallback={<></>}>
            <PaymentSuccessAsync />
          </Suspense>
          <PaymentSuccessClient />
          <div className="bg-background flex w-full flex-col items-center gap-4 rounded-md border p-4">
            <div className="flex w-fit items-center justify-center gap-2 rounded-md border p-3">
              <CheckCircle className="h-5 w-5 stroke-[1.5]" />
            </div>
            <div className="flex flex-col items-center gap-1">
              <h4 className="text-md font-semibold">Payment Successful</h4>
              <p className="text-muted-foreground text-center text-sm">
                Thank you for your purchase! Your account has been activated and
                you&apos;ll be redirected to the curation process shortly.
              </p>
              <div className="py-3">
                <Loader2 className="text-muted-foreground h-5 w-5 animate-spin" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

const PaymentSuccessAsync = async () => {
  const [billing, supabase] = await Promise.all([
    flowgladServer.getBilling(),
    createClient(),
  ])
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user?.id) {
    return null
  }

  if (billing.currentSubscriptions && billing.currentSubscriptions.length > 0) {
    const result = await updateUserPendingAccess(user.id, 1)
    if (result.success) {
      return <PaymentSuccessClient />
    }
  }

  return <PaymentSuccessClient />
}
