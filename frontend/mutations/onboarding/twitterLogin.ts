"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { encryptPassword } from "@/lib/encryptPassword"
import { configLoginSchema } from "@/schemas/onboarding/config-schemas"
import { db, onboardingTable, eq } from "@squib/db"
import z from "zod"

export async function twitterLogin(data: z.infer<typeof configLoginSchema>) {
  try {
    const validated = configLoginSchema.safeParse(data)
    if (!validated.success) {
      console.error("[twitterLogin.ts] Invalid data", validated.error)
      return { error: "Invalid data" }
    }

    const { data: user, error } = await getUserInfo({
      withOnboarding: true,
    })
    if (error || !user) {
      console.error("[twitterLogin.ts] User not found", user)
      return { error: "User not found" }
    }
    if (!user.onboarding) {
      console.error("[twitterLogin.ts] User not onboarded", user)
      return { error: "User not onboarded" }
    }

    const { data: encryptedPassword, error: encryptError } =
      await encryptPassword(validated.data.password)
    if (encryptError || !encryptedPassword) {
      console.error(
        "[twitterLogin.ts] Failed to encrypt password",
        encryptError
      )
      return { error: "Failed to encrypt password" }
    }

    await db
      .update(onboardingTable)
      .set({
        twitterCredentials: {
          username: validated.data.username,
          password: encryptedPassword,
          email: validated.data.email,
        },
      })
      .where(eq(onboardingTable.userId, user.id))

    return { error: null }
  } catch (error) {
    console.error("[twitterLogin.ts] Failed to login", error)
    return { error: "Failed to login" }
  }
}
