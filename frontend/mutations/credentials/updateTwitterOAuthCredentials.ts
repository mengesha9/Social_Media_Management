"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { credentialsTable, db, oauthTokensTable, InferSelectModel, TwitterCredentialsOAuth, eq } from "@squib/db"

export async function updateTwitterOAuthCredentials(
  credentials: TwitterCredentialsOAuth,
  credentialsId?: string,
) {
  try {
    const { data, error } = await getUserInfo()
    if (!data || error) {
      console.error("[updateTwitterOAuthCredentials] User not found", error)
      return { data: null, error: "User not found" }
    }

    // Use transaction to ensure all operations succeed or fail together
    const updatedCredentials = await db.transaction(async (tx) => {
      let credentials_result: InferSelectModel<typeof credentialsTable> | null = null

      if (credentialsId) {
        // Update existing credentials
        const [upd] = await tx
          .update(credentialsTable)
          .set({
            data: credentials,
            lastError: null,
            updatedAt: new Date(),
          })
          .where(eq(credentialsTable.id, credentialsId))
          .returning()
        credentials_result = upd

        // Update OAuth tokens if they exist
        await tx
          .update(oauthTokensTable)
          .set({
            accessToken: credentials.oauthData.accessToken,
            refreshToken: credentials.oauthData.refreshToken,
            expiresAt: credentials.oauthData.expiresAt,
            scope: credentials.oauthData.scope,
            updatedAt: new Date(),
          })
          .where(eq(oauthTokensTable.credentialsId, credentialsId))
      } else {
        // Insert new credentials
        const [newCredentials] = await tx
          .insert(credentialsTable)
          .values({
            client: "twitter",
            userId: data.id,
            data: credentials,
          })
          .returning()
        
        credentials_result = newCredentials

        // Insert OAuth tokens for better management
        if (newCredentials) {
          await tx.insert(oauthTokensTable).values({
            credentialsId: newCredentials.id,
            accessToken: credentials.oauthData.accessToken,
            refreshToken: credentials.oauthData.refreshToken,
            tokenType: 'bearer',
            expiresAt: credentials.oauthData.expiresAt,
            scope: credentials.oauthData.scope,
          })
        }
      }

      return credentials_result
    })
    return { data: updatedCredentials, error: null }
  } catch (error) {
    console.error("[updateTwitterOAuthCredentials] Error updating Twitter OAuth credentials", error)
    return { data: null, error: "Failed to update Twitter OAuth credentials" }
  }
}