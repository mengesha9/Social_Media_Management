"use server"

import { AGENT_API_VALIDATE_TWITTER_CREDENTIALS_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { configLoginSchema } from "@/schemas/onboarding/config-schemas"
import { credentialsTable, db, eq, InferSelectModel } from "@squib/db"
import { encryptPassword } from "@squib/encryption"
import z from "zod"

export async function updateTwitterCredentials(
  values: z.infer<typeof configLoginSchema> & { cookieData?: any },
  credentialsId?: string,
) {
  try {
    const { data, error } = await getUserInfo()
    if (!data || error) {
      console.error("[updateTwitterCredentials] User not found", error)
      return { data: null, error: "User not found" }
    }

    let updatedCredentials: InferSelectModel<typeof credentialsTable> | null = null

    // Skip validation if we have cookies
    if (!values.cookieData) {
      const encryptedPassword = await encryptPassword(values.password)
      if (!encryptedPassword) {
        console.error("[updateTwitterCredentials] Failed to encrypt password")
        return { data: null, error: "Failed to encrypt password" }
      }

      const validationResponse = await fetchWithAuthServer(
        AGENT_API_VALIDATE_TWITTER_CREDENTIALS_URL,
        {
          method: "POST",
          body: JSON.stringify({
            client: "twitter",
            username: values.username,
            password: encryptedPassword,
            email: values.email,
          }),
        },
      )
      if (!validationResponse.ok) {
        const resText = await validationResponse.text()
        console.error("[updateTwitterCredentials] Failed to validate credentials", resText)
        return { data: null, error: resText }
      }
    }
    
    const encryptedPassword = values.cookieData ? "" : await encryptPassword(values.password)

    if (credentialsId) {
      const [upd] = await db
        .update(credentialsTable)
        .set({
          data: {
            client: "twitter",
            username: values.username,
            password: encryptedPassword,
            email: values.email,
            ...(values.cookieData && { cookieData: values.cookieData }),
          },
          lastError: null,
          updatedAt: new Date(),
        })
        .where(eq(credentialsTable.id, credentialsId))
        .returning()
      updatedCredentials = upd
    } else {
      const [upd] = await db
        .insert(credentialsTable)
        .values({
          client: "twitter",
          userId: data.id,
          data: {
            client: "twitter",
            username: values.username,
            password: encryptedPassword,
            email: values.email,
            ...(values.cookieData && { cookieData: values.cookieData }),
          },
        })
        .returning()
      updatedCredentials = upd
    }
    return { data: updatedCredentials, error: null }
  } catch (error) {
    console.error("[updateTwitterCredentials] Error updating Twitter credentials", error)
    return { data: null, error: "Failed to update Twitter credentials" }
  }
}
