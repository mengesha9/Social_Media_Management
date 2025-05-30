"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { socialSchema } from "@/schemas/onboarding/form-schemas"
import { db, eq, processTable } from "@squib/db"
import { z } from "zod"

export default async function updateOnboardingCredentials(
  data: z.infer<typeof socialSchema>
) {
  const result = socialSchema.safeParse(data)

  if (!result.success) {
    return { error: result.error.message }
  }
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { error: "User not found" }
  }

  try {
    if (!user.onboardingProcess) {
      await db
        .update(processTable)
        .set({
          credentials: {
            twitterUsername: result.data.username,
            twitterEmail: result.data.email,
            twitterPassword: result.data.password,
          },
        })
        .where(eq(processTable.userId, user.id))
    } else {
      await db.insert(processTable).values({
        userId: user.id,
        step: 1,
        credentials: {
          twitterUsername: result.data.username,
          twitterEmail: result.data.email,
          twitterPassword: result.data.password,
        },
      })
    }
    return { error: null }
  } catch (error) {
    return { error: "Error updating onboarding credentials" }
  }
}
