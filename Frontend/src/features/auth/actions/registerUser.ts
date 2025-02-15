"use server"

import { createClient } from "@/lib/utils/supabase/server"
import { agentSignUpSchema } from "../schemas/agent-schema"

export default async function registerUser(data: {
  email: string
  password: string
  fullName: string
}) {
  const result = agentSignUpSchema.safeParse(data)
  if (!result.success) {
    return { success: false, error: "schema-failed" }
  }
  const supabase = await createClient()

  const { data: userData, error } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
    options: {
      data: {
        full_name: data.fullName,
        onboard_complete: false,
        email: data.email,
      },
    },
  })

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, user: userData.user }
}
