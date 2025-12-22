"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  InferSelectModel,
  type RedditCredentialsOAuth,
  credentialsTable,
  db,
  eq,
  oauthTokensTable,
} from "@squib/db"
import logger from "@squib/logger"

export async function updateRedditOAuthCredentials(
  credentials: RedditCredentialsOAuth,
  credentialsId?: string,
  context?: "user" | "organization",
  agencyId?: string,
) {
  try {
    const { data, error } = await getUserInfo({
      withOrganization: context === "organization",
      withAgencyRole: context === "organization",
    })
    if (!data || error) {
      return { data: null, error: "User not found" }
    }

    // If agencyId is provided (invite flow), use it directly and skip permission check
    const targetAgencyId = agencyId || data.agencyId

    // If organization context, verify user has permission (unless agencyId provided for invite)
    if (context === "organization" && !agencyId) {
      if (!data.agencyId) {
        return { data: null, error: "User is not part of an organization" }
      }
      const userRole =
        "agencyRole" in data ? (data.agencyRole as { role: string } | null)?.role : null
      if (userRole !== "owner" && userRole !== "admin") {
        return {
          data: null,
          error: "You do not have permission to manage organization credentials",
        }
      }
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
                scope: credentials.oauthData.scope,
              },
            } as {
              client: "reddit"
              username: string
              userId: string
              oauthData: {
                accessToken: string
                refreshToken: string
                expiresAt: Date
                scope: string
              }
            },
            lastError: null,
            updatedAt: new Date(),
          })
          .where(eq(credentialsTable.id, credentialsId))
          .returning()
        credentials_result = upd

        // Insert OAuth tokens in dedicated table (append-only SSOT)
        await tx.insert(oauthTokensTable).values({
          credentialsId: credentialsId,
          accessToken: credentials.oauthData.accessToken,
          refreshToken: credentials.oauthData.refreshToken,
          tokenType: "bearer",
          expiresAt: credentials.oauthData.expiresAt,
          scope: credentials.oauthData.scope,
        })

        logger.info("Updated Reddit OAuth credentials", {
          credentialsId,
          username: credentials.username,
        })
      } else {
        // Insert new credentials (basic info only, not tokens)
        // If organization context, set agencyId instead of userId
        const [newCredentials] = await tx
          .insert(credentialsTable)
          .values({
            client: "reddit",
            userId: context === "organization" ? null : data.id,
            agencyId: context === "organization" ? targetAgencyId : null,
            data: {
              client: credentials.client,
              username: credentials.username,
              userId: credentials.userId,
              oauthData: {
                // Don't store tokens in credentials table - use oauthTokensTable as single source of truth
                accessToken: "",
                refreshToken: "",
                expiresAt: new Date(0),
                scope: credentials.oauthData.scope,
              },
            } as {
              client: "reddit"
              username: string
              userId: string
              oauthData: {
                accessToken: string
                refreshToken: string
                expiresAt: Date
                scope: string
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
            tokenType: "bearer",
            expiresAt: credentials.oauthData.expiresAt,
            scope: credentials.oauthData.scope,
          })

          logger.info("Created new Reddit OAuth credentials", {
            credentialsId: newCredentials.id,
            username: credentials.username,
          })
        }
      }

      return credentials_result
    })
    return { data: updatedCredentials, error: null }
  } catch (error) {
    logger.error("Failed to update Reddit OAuth credentials", { error })
    return { data: null, error: "Failed to update Reddit OAuth credentials" }
  }
}
