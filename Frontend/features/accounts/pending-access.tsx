"use client"

import { Button } from "@/components/ui/button"
import { signOutUser } from "@/mutations/user/signOutUser"
import { Loader2, LogOut } from "lucide-react"
import { useRouter } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import DemoAppointment from "./pending-access-sections/demo-appointment"
import KeepInTouch from "./pending-access-sections/keep-in-touch"

// TODO: Conditionally render the demo card based on the user's pendingStep

export default function PendingAccess() {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [pendingAccessValue, setPendingAccessValue] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  // Fetch the user's pending_access value
  useEffect(() => {
    const fetchPendingAccessValue = async () => {
      try {
        const supabase = createClient()
        const { data: { user }, error } = await supabase.auth.getUser()
        
        if (error) {
          console.error("Error fetching user:", error)
          return
        }
        
        if (user) {
          // For testing, we're setting this to 1
          const pendingAccess = 2
          setPendingAccessValue(pendingAccess)
        }
      } catch (error) {
        console.error("Error in useEffect:", error)
      } finally {
        setIsLoading(false)
      }
    }
    
    fetchPendingAccessValue()
  }, [])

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

    // For testing, we're only showing KeepInTouch (1) or DemoAppointment (2)
    if (pendingAccessValue === 2) {
      return <DemoAppointment />
    } else {
      // Default to KeepInTouch for testing
      return <KeepInTouch />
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
      <div className="flex flex-col gap-6 w-full">
        {renderContent()}
        <div className="flex justify-center w-full px-4 py-4">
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
    </Suspense>
  )
}
