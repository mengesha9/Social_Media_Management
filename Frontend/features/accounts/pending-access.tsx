"use client"

import { Button } from "@/components/ui/button"
import { signOutUser } from "@/mutations/user/signOutUser"
import { Loader2, LogOut } from "lucide-react"
import { useRouter } from "next/navigation"
import { Suspense, useState } from "react"
import MainPage from "./pending-access-sections/main-page"
import PaymentSuccess from "./pending-access-sections/payment-success"

export default function PendingAccess({
  initialPendingAccess,
}: {
  initialPendingAccess: number
}) {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const router = useRouter()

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
    switch (initialPendingAccess) {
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
