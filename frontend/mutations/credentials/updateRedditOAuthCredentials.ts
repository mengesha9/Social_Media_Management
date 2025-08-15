"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { credentialsTable, db, oauthTokensTable, InferSelectModel, RedditCredentialsOAuth, eq } from "@squib/db"
import logger from "@squib/logger"

export async function updateRedditOAuthCredentials(
  credentials: RedditCredentialsOAuth,
  credentialsId?: string,
) {
  try {
    const { data, error } = await getUserInfo()
    if (!data || error) {
      return { data: null, error: "User not found" }
    }

    // Use transaction to ensure all operations succeed or fail together
    const updatedCredentials = await db.transaction(async (tx) => {
      let credentials_result: InferSelectModel<typeof credentialsTable> | null = null

      if (credentialsId) {
        // Update existing credentials (basic info only, not tokens)
        const [upd] = await tx
          .update(credentialsTable)
          .set({
            data: {
              client: credentials.client,
              username: credentials.username,
              userId: credentials.userId,
              oauthData: {
                // Don't store tokens in credentials table - use oauthTokensTable as single source of truth
                accessToken: "", 
                refreshToken: "",
                expiresAt: new Date(0),
                scope: credentials.oauthData.scope
              }
            },
            lastError: null,
            updatedAt: new Date(),
          })
          .where(eq(credentialsTable.id, credentialsId))
          .returning()
        credentials_result = upd

        // Update OAuth tokens in dedicated table (single source of truth)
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
        
        logger.info('Updated Reddit OAuth credentials', { credentialsId, username: credentials.username })
      } else {
        // Insert new credentials (basic info only, not tokens)
        const [newCredentials] = await tx
          .insert(credentialsTable)
          .values({
            client: "reddit",
            userId: data.id,
            data: {
              client: credentials.client,
              username: credentials.username,
              userId: credentials.userId,
              oauthData: {
                // Don't store tokens in credentials table - use oauthTokensTable as single source of truth
                accessToken: "", 
                refreshToken: "",
                expiresAt: new Date(0),
                scope: credentials.oauthData.scope
              }
            },
          })
          .returning()
        
        credentials_result = newCredentials

        // Insert OAuth tokens in dedicated table (single source of truth)
        if (newCredentials) {
          await tx.insert(oauthTokensTable).values({
            credentialsId: newCredentials.id,
            accessToken: credentials.oauthData.accessToken,
            refreshToken: credentials.oauthData.refreshToken,
            tokenType: 'bearer',
            expiresAt: credentials.oauthData.expiresAt,
            scope: credentials.oauthData.scope,
          })
          
          logger.info('Created new Reddit OAuth credentials', { 
            credentialsId: newCredentials.id, 
            username: credentials.username 
          })
        }
      }

      return credentials_result
    })
    return { data: updatedCredentials, error: null }
  } catch (error) {
    logger.error('Failed to update Reddit OAuth credentials', { error })
    return { data: null, error: "Failed to update Reddit OAuth credentials" }
  }
}