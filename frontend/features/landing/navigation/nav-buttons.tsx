import { createClient } from "@/lib/supabase/server"
import HeaderButton from "../ui/header-button"
import { cn } from "@/utils/ui/utils"
import { Suspense } from "react"

export default function LandingNavigationButtons() {
  return (
    <Suspense fallback={<LandingNavigationLoggedOut />}>
      <LandingNavigationFetch />
    </Suspense>
  )
}

async function LandingNavigationFetch() {
  const supabase = await createClient()
  const { data: user } = await supabase.auth.getUser()
  if (!user) {
    return <LandingNavigationLoggedOut />
  } else {
    return <LandingNavigationLoggedIn />
  }
}

function LandingNavigationLoggedIn() {
  return (
    <>
      <div className={cn("hidden w-fit justify-end gap-2 md:flex")}>
        <HeaderButton
          variant="primary"
          size="sm"
          hoverEffect={false}
          shadowEffect={false}
          className="shadow-sm hover:shadow-md"
          action="link"
          href="/dashboard/overview"
        >
          Dashboard
        </HeaderButton>
      </div>
      <li className="py-6 md:hidden">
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
      </li>
    </>
  )
}

function LandingNavigationLoggedOut() {
  return (
    <>
      <div className={cn("hidden w-fit justify-end gap-2 md:flex")}>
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
      <li className="py-6 md:hidden">
        <HeaderButton
          variant="outline"
          size="md"
          action="link"
          href="/accounts/sign-in"
          hoverEffect={false}
          shadowEffect={false}
          className="w-full justify-center"
        >
          Login
        </HeaderButton>
        <HeaderButton
          variant="primary"
          size="md"
          action="link"
          href="/accounts/sign-up"
          hoverEffect={false}
          shadowEffect={false}
          className="mt-4 w-full justify-center"
        >
          Sign up
        </HeaderButton>
      </li>
    </>
  )
}
