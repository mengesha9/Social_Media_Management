"use server"

import { AGENT_API_VERIFY_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { encryptPassword } from "@/lib/encryptPassword"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { socialSchema } from "@/schemas/onboarding/form-schemas"
import { db, eq, processTable } from "@squib/db"
import { z } from "zod"

export default async function updateOnboardingCredentials(
  data: z.infer<typeof socialSchema>
) {
  const result = socialSchema.safeParse(data)

  if (!result.success) {
    console.error("Invalid data", result.error.message)
    return { error: result.error.message }
  }
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error("User not found")
    return { error: "User not found" }
  }

  await new Promise((resolve) => setTimeout(resolve, 1000))

  const { data: encryptedPassword, error: encryptError } =
    await encryptPassword(data.password)
  if (encryptError || !encryptedPassword) {
    console.error("Error encrypting password", encryptError)
    return { error: "Error encrypting password" }
  }

  // const res = await fetchWithAuthServer(AGENT_API_VERIFY_URL, {
  //   method: "POST",
  //   body: JSON.stringify({
  //     username: data.username,
  //     email: data.email,
  //     password: data.password,
  //   }),
  // })

  // let verifyData = null
  // if (res.status === 404) {
  //   console.error("Express api not built, saving credentials anyways bc fml")
  // } else if (!res.ok) {
  //   console.error("Error verifying account:", res.statusText)
  //   return { error: "Failed to verify account" }
  // } else {
  //   verifyData = await res.json()
  //   if (verifyData.code !== 0) {
  //     return { error: verifyData.code }
  //   }
  // }

  try {
    if (
      user.onboardingProcess !== undefined &&
      user.onboardingProcess.credentials.twitterUsername !== ""
    ) {
      await db
        .update(processTable)
        .set({
          credentials: {
            twitterUsername: result.data.username,
            twitterEmail: result.data.email,
            twitterPassword: encryptedPassword,
          },
        })
        .where(eq(processTable.userId, user.id))
      return { error: null }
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
      return { error: null }
    }
  } catch (error) {
    console.error("Error updating onboarding credentials", error)
    return { error: "Error updating onboarding credentials" }
  }
}
