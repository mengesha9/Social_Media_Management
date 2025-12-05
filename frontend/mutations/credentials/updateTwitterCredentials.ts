"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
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
      return { data: null, error: "User not found" }
    }

    let updatedCredentials: InferSelectModel<typeof credentialsTable> | null = null

    // Validate credentials (with either password or cookies)
    const encryptedPassword = await encryptPassword(values.password)
    if (!encryptedPassword) {
      return { data: null, error: "Failed to encrypt password" }
    }
    const trpc = await createServerTRPCClient()

    try {
      await trpc.sigma.validateCredentials.mutate({
        client: "twitter",
        username: values.username,
        email: values.email,
        password: encryptedPassword,
        ...(values.cookieData && { cookieData: values.cookieData }),
      })
    } catch (error) {
      return { data: null, error: error instanceof Error ? error.message : "Validation failed" }
    }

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
    return { data: null, error: "Failed to update Twitter credentials" }
  }
}
