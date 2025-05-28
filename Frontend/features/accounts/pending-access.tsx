"use client"

import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { signOutUser } from "@/mutations/user/signOutUser"
import { Loader2, LogOut } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import { checkBilling } from "../../mutations/user/checkBilling"
import MainPage from "./pending-access-sections/main-page"
import PaymentSuccess from "./pending-access-sections/payment-success"

export default function PendingAccess() {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [pendingAccessValue, setPendingAccessValue] = useState<number | null>(
    null
  )
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // Fetch the user's pending_access value
  const fetchPendingAccessValue = async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser()

      if (error) {
        console.error("Error fetching user:", error)
        return
      }

      if (user) {
        // Get the actual pending_access value from the user metadata
        const pendingAccess = (user.user_metadata.pending_access as number) || 0
        setPendingAccessValue(pendingAccess)
      }
    } catch (error) {
      console.error("Error in fetchPendingAccessValue:", error)
    }
  }

  // Check for checkout success parameter and show toast
  useEffect(() => {
    const handleCheckoutSuccess = async () => {
      if (searchParams?.get("checkout") === "success") {
        // Check billing and update pending access
        const result = await checkBilling()

        if (result.success) {
          // Re-fetch the user data to get the updated pending_access value
          await fetchPendingAccessValue()
        }

        // Clean up the URL to remove the parameter
        const newUrl = window.location.pathname
        window.history.replaceState({}, document.title, newUrl)
      }
    }

    handleCheckoutSuccess()
  }, [searchParams])

  // Initial fetch of pending access value
  useEffect(() => {
    const loadPendingAccess = async () => {
      setIsLoading(true)
      await fetchPendingAccessValue()
      setIsLoading(false)
    }

    loadPendingAccess()
  }, [pathname])

  // Handle sign out
  const handleSignOut = async () => {
    try {
      setIsSigningOut(true)
      const { success } = await signOutUser()
      if (success) {
        router.push("/accounts/sign-in")
      }
    } catch (error) {
      console.error("Error signing out:", error)
    } finally {
      setIsSigningOut(false)
    }
  }

  // Render the appropriate component based on the pending_access value
  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )
    }

    switch (pendingAccessValue) {
      case 0:
        return <MainPage />
      case 1:
        return <PaymentSuccess />
      default:
        return <MainPage />
    }
  }

  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <Loader2 className="h-10 w-10 animate-spin" />
        </div>
      }
    >
      <div className="w-screen">
        <div className="flex flex-col gap-6">
          {renderContent()}
          <div className="flex w-full justify-center px-4 py-4">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="flex items-center gap-2"
            >
              {isSigningOut ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing out...
                </>
              ) : (
                <>
                  <LogOut className="h-4 w-4" />
                  Sign out
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </Suspense>
  )
}
