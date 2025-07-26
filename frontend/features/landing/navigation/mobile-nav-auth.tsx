import React, { Suspense } from "react"
import HeaderButton from "../ui/header-button"
import { createClient } from "@/lib/supabase/server"

export default function MobileNavAuth() {
  return (
    <Suspense fallback={<MobileNavAuthLoggedOut />}>
      <MobileNavAuthFetch />
    </Suspense>
  )
}

async function MobileNavAuthFetch() {
  try {
    const supabase = await createClient()
    const { data: user, error } = await supabase.auth.getUser()
    if (error || !user.user) {
      return <MobileNavAuthLoggedOut />
    } else {
      return <MobileNavAuthLoggedIn />
    }
  } catch (error) {
    console.error('Auth check failed:', error)
    return <MobileNavAuthLoggedOut />
  }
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
        className="!text-white py-2 shadow-sm hover:shadow-md"
        action="link"
        href="/accounts/sign-up"
      >
        Sign up
      </HeaderButton>
    </div>
  )
}
