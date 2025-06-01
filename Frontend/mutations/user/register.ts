"use server"

import { createClient } from "@/lib/supabase/server"
import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import { z } from "zod"

type RegistrationData = z.infer<typeof signUpSchema>

export default async function registerUser(
  values: RegistrationData,
  isRegistered: boolean = true
) {
  const validationResult = signUpSchema.safeParse(values)
  if (!validationResult.success) {
    console.error("Invalid input data:", validationResult.error)
    return { data: null, error: "Invalid input data" }
  }

  const supabase = await createClient()

  const userData = validationResult.data

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  try {
    const response = await supabase.auth.signUp({
      email: userData.email,
      password: userData.password,
      options: {
        data: {
          full_name: userData.fullName,
          email: userData.email,
          timezone,
          pending_access: 0,
          onboard_complete: false,
          isRegistered,
        },
      },
    })

    if (response.error) {
      console.error("Supabase create user error:", response.error)
      return {
        data: null,
        error: `Supabase create user error: ${response.error.code}, Message: ${response.error.message}, Reason: ${response.error.cause}`,
      }
    }

    if (!response.data.user) {
      console.error("User not created")
      return { data: null, error: "User not created" }
    }

    if (process.env.NODE_ENV === "production") {
      sendRegisterMessage(response.data.user)
    }

    return { data: true, error: null }
  } catch (error) {
    console.error("Supabase user creation error:", error)
    return { data: null, error: "Failed to create user account" }
  }
}
