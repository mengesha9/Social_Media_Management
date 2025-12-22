"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  InferSelectModel,
  TwitterCredentialsOAuth,
  credentialsTable,
  db,
  eq,
  oauthTokensTable,
} from "@squib/db"

export async function updateTwitterOAuthCredentials(
  credentials: TwitterCredentialsOAuth,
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
              email: credentials.email,
              ...(credentials.profileImageUrl && { profileImageUrl: credentials.profileImageUrl }),
              oauthData: {
                clientId: credentials.oauthData.clientId,
                userId: credentials.oauthData.userId,
                // Don't store tokens in credentials table - use oauthTokensTable as single source of truth
                accessToken: "",
                refreshToken: "",
                expiresAt: new Date(0),
                scope: credentials.oauthData.scope,
              },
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
      } else {
        // Insert new credentials (basic info only, not tokens)
        // If organization context, set agencyId instead of userId
        const [newCredentials] = await tx
          .insert(credentialsTable)
          .values({
            client: "twitter",
            userId: context === "organization" ? null : data.id,
            agencyId: context === "organization" ? targetAgencyId : null,
            data: {
              client: credentials.client,
              username: credentials.username,
              email: credentials.email,
              ...(credentials.profileImageUrl && { profileImageUrl: credentials.profileImageUrl }),
              oauthData: {
                clientId: credentials.oauthData.clientId,
                userId: credentials.oauthData.userId,
                // Don't store tokens in credentials table - use oauthTokensTable as single source of truth
                accessToken: "",
                refreshToken: "",
                expiresAt: new Date(0),
                scope: credentials.oauthData.scope,
              },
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
        }
      }

      return credentials_result
    })
    return { data: updatedCredentials, error: null }
  } catch {
    return { data: null, error: "Failed to update Twitter OAuth credentials" }
  }
}
