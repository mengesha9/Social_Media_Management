import { createClient } from "@/lib/supabase/server"
import HeaderButton from "../ui/header-button"
import { cn } from "@/utils/ui/utils"
import { Suspense } from "react"

export default function DesktopNavFetch() {
  return (
    <Suspense fallback={<DesktopNavLoggedOut />}>
      <DesktopNav />
    </Suspense>
  )
}

async function DesktopNav() {
  try {
    const supabase = await createClient()
    const { data: user, error } = await supabase.auth.getUser()
    if (error || !user.user) {
      return <DesktopNavLoggedOut />
    } else {
      return <DesktopNavLoggedIn />
    }
  } catch (error) {
    console.error('Auth check failed:', error)
    return <DesktopNavLoggedOut />
  }
}

function DesktopNavLoggedIn() {
  return (
    <div className={cn("flex w-fit justify-end gap-2")}>
      <HeaderButton
        variant="primary"
        size="sm"
        hoverEffect={false}
        shadowEffect={false}
        className="text-white shadow-sm hover:shadow-md"
        action="link"
        href="/dashboard/overview"
      >
        Dashboard
      </HeaderButton>
    </div>
  )
}

function DesktopNavLoggedOut() {
  return (
    <div className={cn("flex w-fit justify-end gap-2")}>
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
        className="!text-white shadow-sm hover:shadow-md"
        action="link"
        href="/accounts/sign-up"
      >
        Sign up
      </HeaderButton>
    </div>
  )
}
