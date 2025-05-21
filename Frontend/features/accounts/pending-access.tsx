"use client"

import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { signOutUser } from "@/mutations/user/signOutUser"
import { Loader2, LogOut } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import ArrForm from "./pending-access-sections/arr-form"
import CheckoutButton from "./pending-access-sections/checkout-button"
import DemoAppointment from "./pending-access-sections/demo-appointment"
import KeepInTouch from "./pending-access-sections/keep-in-touch"

// SearchParamsProvider component that uses useSearchParams
function SearchParamsProvider({ children }: { children: React.ReactNode }) {
  const searchParams = useSearchParams()

  return (
    <div data-search-params={searchParams.toString()} className="w-full">
      {children}
    </div>
  )
}

// TODO: Conditionally render the demo card based on the user's pendingStep

export default function PendingAccess() {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [pendingAccessValue, setPendingAccessValue] = useState<number | null>(
    null
  )
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()
  const [isCheckingOut] = useState(false)

  // Fetch the user's pending_access value
  useEffect(() => {
    const fetchPendingAccessValue = async () => {
      setIsLoading(true)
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
          const pendingAccess =
            (user.user_metadata.pending_access as number) || 0
          setPendingAccessValue(pendingAccess)
        }
      } catch (error) {
        console.error("Error in useEffect:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchPendingAccessValue()
    // Run when URL changes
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

  const handleCheckoutComplete = async () => {
    console.log("Checking out...")
    await new Promise((resolve) => setTimeout(resolve, 5000))
    console.log("Checkout complete")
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
        return <ArrForm />
      case 1:
        return (
          <div className="flex flex-col gap-4">
            <KeepInTouch />
            <CheckoutButton
              onCheckoutComplete={handleCheckoutComplete}
              isLoading={isCheckingOut}
            />
          </div>
        )
      case 2:
        return <DemoAppointment />
      case 3:
        return (
          <CheckoutButton
            onCheckoutComplete={handleCheckoutComplete}
            isLoading={isCheckingOut}
          />
        )
      default:
        return <ArrForm />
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
      <SearchParamsProvider>
        <div className="w-screen">
          <div className="flex w-full flex-col gap-6">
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
      </SearchParamsProvider>
    </Suspense>
  )
}
