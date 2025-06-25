"use server"

import { createClient } from "@/lib/supabase/server"
import { updatePasswordSchema } from "@/schemas/accounts/sign-up-schema"
import { z } from "zod"

export default async function updatePassword(
  values: z.infer<typeof updatePasswordSchema>
) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.updateUser({
    password: values.password,
  })

  if (error) {
    return { error: error.message }
  }

  return { data }
}
