"use client"

import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { LogOutIcon } from "lucide-react"
import { useState } from "react"

export default function SignoutButton() {
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()

  const handleSignOut = async () => {
    setIsLoading(true)
    await supabase.auth.signOut()
    window.location.reload()
    setIsLoading(false)
  }
  return (
    <Button loading={isLoading} onClick={handleSignOut} variant="outline">
      Sign out <LogOutIcon />
    </Button>
  )
}
