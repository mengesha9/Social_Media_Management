import Link from "next/link"

import { cn } from "@/lib/utils"

import { buttonVariants } from "@/components/ui/button"
import Logo from "@/components/interface/logo/logo"
import getPublicUrl from "@/lib/getPublicUrl"

const AuthNavigation = ({ isSignIn }: { isSignIn?: boolean }) => {
  return (
    <nav className="flex items-center justify-between">
      <Logo href={getPublicUrl() + "/"} />
      <div className="hidden sm:flex items-center gap-2">
        {isSignIn ? (
          <>
            <p className="text-sm">Don&apos;t have an account?</p>
            <Link
              href="/accounts/sign-up"
              className={cn(buttonVariants({ variant: "link" }), "text-sm p-0")}
            >
              Create
            </Link>
          </>
        ) : (
          <>
            <p className="text-sm">Already have an account?</p>
            <Link
              href="/accounts/sign-in"
              className={cn(buttonVariants({ variant: "link" }), "text-sm p-0")}
            >
              Login
            </Link>
          </>
        )}
      </div>
    </nav>
  )
}

export default AuthNavigation
