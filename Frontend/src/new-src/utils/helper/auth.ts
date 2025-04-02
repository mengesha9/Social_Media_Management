import { createClient } from "@/lib/utils/supabase/server"
import { redirect } from "next/navigation"
import { cache } from "react"

// Use cache to ensure getCurrentUser is only called once per request
export const getCurrentUser = cache(async () => {
  try {
    const supabase = await createClient()
    
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      redirect("/accounts/sign-in")
    }
    
    return { user }
  } catch (error) {
    console.error("Error getting current user:", error)
    redirect("/accounts/sign-in")
  }
})

export const getUserId = cache(async () => {
  const { user } = await getCurrentUser()
  return user.id
}) 