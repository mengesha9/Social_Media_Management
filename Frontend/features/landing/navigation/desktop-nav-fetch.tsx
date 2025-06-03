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
  const supabase = await createClient()
  const { data: user } = await supabase.auth.getUser()
  if (!user.user) {
    return <DesktopNavLoggedOut />
  } else {
    return <DesktopNavLoggedIn />
  }
}

function DesktopNavLoggedIn() {
  return (
    <div className={cn("ml-auto hidden w-fit justify-end gap-2 md:flex")}>
      <HeaderButton
        variant="primary"
        size="sm"
        hoverEffect={false}
        disabled
        shadowEffect={false}
        className="shadow-sm hover:shadow-md"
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
    <div className={cn("hidden w-fit justify-end gap-2 md:flex")}>
      <HeaderButton
        variant="outline"
        size="sm"
        hoverEffect={false}
        disabled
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
        disabled
        className="shadow-sm hover:shadow-md"
        action="link"
        href="/accounts/sign-up"
      >
        Sign up
      </HeaderButton>
    </div>
  )
}
