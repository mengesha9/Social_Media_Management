"use client"

import { Button, buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { VariantProps } from "class-variance-authority"
import { LogOutIcon } from "lucide-react"
import { useState } from "react"
import { trackSignOut } from "@/lib/posthog-events"

export default function SignoutButton({
  variant = "outline",
  className,
}: {
  variant?: VariantProps<typeof buttonVariants>["variant"]
  className?: string
}) {
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()

  const handleSignOut = async () => {
    setIsLoading(true)
    trackSignOut()
    await supabase.auth.signOut()
    window.location.reload()
    setIsLoading(false)
  }
  return (
    <Button
      loading={isLoading}
      onClick={handleSignOut}
      variant={variant}
      className={className}
    >
      Sign out <LogOutIcon />
    </Button>
  )
}
