"use client"

import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { toast } from "@/utils/toast"
import { LogOut } from "lucide-react"
import React, { useState } from "react"

export default function SignOutPendingAccess() {
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleSignOut = async () => {
    const client = createClient()
    setIsSigningOut(true)
    const { error } = await client.auth.signOut()
    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    }
    window.location.reload()
  }
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleSignOut}
      loading={isSigningOut}
      className="animate-content-up-3 flex items-center gap-2"
    >
      <LogOut className="h-4 w-4" />
      Sign out
    </Button>
  )
}
