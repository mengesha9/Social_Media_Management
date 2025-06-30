"use client"
import { createClient } from "@/lib/supabase/client"
import { Loader2, LogOutIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

export default function DashboardNavUserSignOut() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleSignOut = async () => {
    setIsLoading(true)
    const client = createClient()
    await client.auth.signOut()
    router.push("/accounts/sign-in")
  }

  return (
    <button
      onClick={(e) => {
        e.preventDefault()
        handleSignOut()
      }}
      disabled={isLoading}
      className="hover:!bg-destructive-background text-destructive flex w-full cursor-pointer items-center justify-between rounded px-3 py-2 text-sm font-medium transition-colors duration-75 disabled:pointer-events-none disabled:cursor-default disabled:opacity-50"
    >
      {isLoading ? (
        <>
          Signing Out...
          <Loader2 className="h-4 w-4 animate-spin" />
        </>
      ) : (
        <>
          Sign Out
          <LogOutIcon className="h-4 w-4" />
        </>
      )}
    </button>
  )
}
