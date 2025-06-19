import { Button, buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import React from "react"

// to avoid the db call
const LandingHeaderAuth = async () => {
  const supabase = await createClient()

  const { data: user } = await supabase.auth.getUser()

  if (!user) {
    return <SignedOutUserView />
  }

  return (
    <SignedInUserView
      pendingAccessStep={parseInt(
        user.user?.user_metadata.pending_access || "4"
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
        className={`${buttonVariants({ variant: "outline" })}`}
      >
        Sign in
      </Link>
      <Link
        href="/accounts/sign-up"
        className={`${buttonVariants({ variant: "primary" })}`}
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
          <Button hoverArrow>Get Started</Button>
        </Link>
      )
    case 2:
      return (
        <Link href="/onboarding/research" className="rounded-md">
          <Button hoverArrow>Get Started</Button>
        </Link>
      )
    case 3:
      return (
        <Link href="/onboarding/curation" className="rounded-md">
          <Button hoverArrow>Get Started</Button>
        </Link>
      )
    case 4:
      return (
        <Link href="/accounts/verify-email" className="rounded-md">
          <Button hoverArrow>Dashboard</Button>
        </Link>
      )
    default:
      return <div>SignedInUserView</div>
  }
}
