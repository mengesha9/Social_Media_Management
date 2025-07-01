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
      return { error: "Invalid data" }
    }

    const { data: user, error } = await getUserInfo({
      withOnboarding: true,
    })
    if (error || !user) {
      return { error: "User not found" }
    }
    if (!user.onboarding) {
      return { error: "User not onboarded" }
    }

    // this is gonna be where we try to login
    await new Promise((resolve) => setTimeout(resolve, 1000))

    const { data: encryptedPassword, error: encryptError } =
      await encryptPassword(validated.data.password)
    if (encryptError || !encryptedPassword) {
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
    console.error(error)
    return { error: "Failed to login" }
  }
}
