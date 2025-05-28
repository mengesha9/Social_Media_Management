"use client"

import { createClient } from "@/lib/supabase/client"
import { updateUserPendingAccess } from "@/mutations/admin/collections/updateUserPendingAccess"
import { checkBilling } from "@/mutations/user/checkBilling"
import { CheckCircle } from "lucide-react"
import { useEffect } from "react"

export default function PaymentSuccess() {
  useEffect(() => {
    const timer = setTimeout(async () => {
      // Check billing to ensure subscription exists
      const result = await checkBilling()

      if (result.success) {
        // Get the current user
        const supabase = createClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (user) {
          // Update pending access to 2 for curation process
          await updateUserPendingAccess(user.id, 2)

          // Refresh the page so middleware can redirect to the correct route
          window.location.reload()
        }
      }
    }, 5000) // 5 second delay

    // Cleanup timer on unmount
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="mx-auto grid max-w-xl grid-cols-2 gap-4">
      <div className="col-span-2 flex flex-col items-center gap-4 rounded-md border border-gray-200 bg-white p-4">
        <div className="flex w-fit items-center justify-center gap-2 rounded-md border border-gray-200 p-3">
          <CheckCircle className="h-5 w-5 stroke-[1.5]" />
        </div>
        <div className="flex flex-col items-center gap-1">
          <h4 className="text-md font-semibold">Payment Successful</h4>
          <p className="text-center text-sm text-gray-500">
            Thank you for your purchase! Your account has been activated and
            you&apos;ll be redirected to the curation process shortly.
          </p>
        </div>
      </div>
    </div>
  )
}
