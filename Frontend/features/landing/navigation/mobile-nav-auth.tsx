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
  if (!user) {
    return <MobileNavAuthLoggedOut />
  } else {
    return <MobileNavAuthLoggedIn />
  }
}

function MobileNavAuthLoggedIn() {
  return (
    <div className="py-6">
      <HeaderButton
        variant="primary"
        size="md"
        action="link"
        href="/dashboard/overview"
        hoverEffect={false}
        shadowEffect={false}
        className="mt-4 w-full justify-center"
      >
        Dashboard
      </HeaderButton>
    </div>
  )
}

function MobileNavAuthLoggedOut() {
  return (
    <div className="py-6">
      <HeaderButton
        variant="outline"
        size="sm"
        hoverEffect={false}
        shadowEffect={false}
        className="shadow-sm hover:shadow-md"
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
        className="shadow-sm hover:shadow-md"
        action="link"
        href="/accounts/sign-up"
      >
        Sign up
      </HeaderButton>
    </div>
  )
}
