import { createClient } from "@/lib/utils/supabase/server"
import { redirect } from "next/navigation"
import { cache } from "react"

// Use cache to ensure getCurrentUser is only called once per request
export const getCurrentUser = cache(async () => {
  const client = await createClient()
  
  const {
    data: { user },
  } = await client.auth.getUser()
  
  if (!user) {
    redirect("/auth/login")
  }
  
  return { user }
})

export const getUserId = cache(async () => {
  const { user } = await getCurrentUser()
  return user.id
}) 