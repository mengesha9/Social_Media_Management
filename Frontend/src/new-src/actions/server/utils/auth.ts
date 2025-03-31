"use server"

import { safeDbOperation } from "@/new-src/server/utils/db"
import { validateServerEnvVars } from "@/new-src/server/utils/env"
import { redirect } from "next/navigation"
import { cache } from "react"

// Use cache to ensure getCurrentUser is only called once per request
export const getCurrentUser = cache(async () => {
  await validateServerEnvVars()
  
  // Use safeDbOperation to safely handle database operations
  const user = await safeDbOperation(async (client) => {
    const { data } = await client.auth.getUser()
    return data.user
  }, null)
  
  if (!user) {
    redirect("/auth/login")
  }
  
  return { user }
})

export const getUserId = cache(async () => {
  const { user } = await getCurrentUser()
  return user.id
}) 