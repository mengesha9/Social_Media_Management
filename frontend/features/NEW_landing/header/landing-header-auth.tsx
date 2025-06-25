import { Button, buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import React from "react"

// to avoid the db call
const LandingHeaderAuth = async () => {
  const supabase = await createClient()

  const { data, error } = await supabase.auth.getUser()

  if (!data.user || error) {
    return <SignedOutUserView />
  }

  return (
    <SignedInUserView
      pendingAccessStep={parseInt(
        data.user.user_metadata.pending_access || "4"
      )}
    />
  )
}
export default LandingHeaderAuth

export const SignedOutUserView = () => {
  return (
    <div className="flex items-center gap-2">
      <Link
        href="/accounts/sign-in"
        className={`${buttonVariants({ variant: "outline" })} max-md:flex-grow`}
      >
        Sign in
      </Link>
      <Link
        href="/accounts/sign-up"
        className={`${buttonVariants({ variant: "primary" })} max-md:flex-grow`}
      >
        Sign up
      </Link>
    </div>
  )
}

export const SignedInUserView = ({
  pendingAccessStep,
}: {
  pendingAccessStep: number
}) => {
  switch (pendingAccessStep) {
    case 1:
      return (
        <Link href="/onboarding/checkout" className="rounded-md">
          <Button hoverArrow className="max-md:w-full">
            Get Started
          </Button>
        </Link>
      )
    case 2:
      return (
        <Link href="/onboarding/research" className="rounded-md">
          <Button hoverArrow className="max-md:w-full">
            Get Started
          </Button>
        </Link>
      )
    case 3:
      return (
        <Link href="/onboarding/curation" className="rounded-md">
          <Button hoverArrow className="max-md:w-full">
            Get Started
          </Button>
        </Link>
      )
    case 4:
      return (
        <Link href="/dashboard/overview" className="rounded-md">
          <Button hoverArrow className="max-md:w-full">
            Dashboard
          </Button>
        </Link>
      )
    default:
      return <div>SignedInUserView</div>
  }
}
