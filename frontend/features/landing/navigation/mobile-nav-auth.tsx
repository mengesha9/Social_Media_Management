"use client"

import { createClient } from "@/lib/supabase/client"
import { useEffect, useState } from "react"
import HeaderButton from "../ui/header-button"

export default function MobileNavAuth() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null)

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      setIsLoggedIn(!!user)
    }

    checkAuth()

    // Subscribe to auth changes
    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setIsLoggedIn(!!session?.user)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  // Show loading state while checking auth
  if (isLoggedIn === null) {
    return <MobileNavAuthLoggedOut />
  }

  return isLoggedIn ? <MobileNavAuthLoggedIn /> : <MobileNavAuthLoggedOut />
}

function MobileNavAuthLoggedIn() {
  return (
    <div className="py-3">
      <HeaderButton
        variant="primary"
        size="md"
        action="link"
        href="/dashboard/overview"
        hoverEffect={false}
        shadowEffect={false}
        className="w-full justify-center py-2"
      >
        Dashboard
      </HeaderButton>
    </div>
  )
}

function MobileNavAuthLoggedOut() {
  return (
    <div className="flex flex-col gap-3 py-3">
      <HeaderButton
        variant="outline"
        size="sm"
        hoverEffect={false}
        shadowEffect={false}
        className="py-2 shadow-sm hover:shadow-md"
        action="link"
        href="/accounts/sign-in"
      >
        Login
      </HeaderButton>
      <HeaderButton
        variant="primary"
        size="sm"
        hoverEffect={false}
        shadowEffect={false}
        className="py-2 !text-white shadow-sm hover:shadow-md"
        action="link"
        href="/accounts/sign-up"
      >
        Sign up
      </HeaderButton>
    </div>
  )
}
