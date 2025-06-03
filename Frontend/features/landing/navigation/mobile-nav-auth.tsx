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
  const supabase = await createClient()
  const { data: user } = await supabase.auth.getUser()
  if (!user.user) {
    return <MobileNavAuthLoggedOut />
  } else {
    return <MobileNavAuthLoggedIn />
  }
}

function MobileNavAuthLoggedIn() {
  return (
    <div className="py-3">
      <HeaderButton
        variant="primary"
        size="md"
        action="link"
        disabled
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
        disabled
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
        disabled
        shadowEffect={false}
        className="py-2 shadow-sm hover:shadow-md"
        action="link"
        href="/accounts/sign-up"
      >
        Sign up
      </HeaderButton>
    </div>
  )
}
