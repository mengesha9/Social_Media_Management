import {
  agencyBucketsTable,
  agencyInvitesTable,
  agencyUserRolesTable,
  AgentSettings,
  agentSettingsTable,
  agentsTable,
  db,
  eq,
} from "@squib/db"
import { TRPCError } from "@trpc/server"
import crypto from "crypto"

export type AgencyInviteType =
  | "onboarding_oauth_dashboard"
  | "onboarding_oauth"
  | "oauth_dashboard"
  | "oauth_only"
  | "onboarding_only"

export async function validateAgencyInviteAccess(userId: string) {
  const userRole = await db.query.agencyUserRolesTable.findFirst({
    where: eq(agencyUserRolesTable.userId, userId),
  })

  if (!userRole) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "User is not part of an organization",
    })
  }

  const role = userRole.role
  if (role !== "owner" && role !== "admin") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have permission to manage invites",
    })
  }

  return {
    agencyId: userRole.agencyId,
    role: userRole.role,
  }
}

export async function createAgencyInviteUtil(
  userId: string,
  email: string,
  platform: "twitter" | "linkedin" | "reddit",
  inviteType: AgencyInviteType,
  agencyBucketId: string,
) {
  const { agencyId } = await validateAgencyInviteAccess(userId)

  const bucket = await db.query.agencyBucketsTable.findFirst({
    where: eq(agencyBucketsTable.id, agencyBucketId),
    with: {
      agency: true,
      agents: true,
    },
  })

  if (!bucket || bucket.agencyId !== agencyId) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Bucket not found or does not belong to your organization",
    })
  }

  const inviteTypesWithoutOnboarding: AgencyInviteType[] = [
    "oauth_dashboard",
    "oauth_only",
    "onboarding_only",
  ]

  let agentId: string | null = null

  if (inviteTypesWithoutOnboarding.includes(inviteType)) {
    const existingAgent = bucket.agents.find((agent) => agent.client === platform)
    if (existingAgent) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Bucket already has an agent of this platform type",
      })
    }

    const settings: AgentSettings =
      platform === "twitter"
        ? {
            client: "twitter",
            postBehavior: "approval",
            replyBehavior: "approval",
            repostBehavior: "approval",
            likeBehavior: "approval",
            quoteBehavior: "approval",
            canPostImages: true,
            maxPostsPerWeek: 7,
            maxRepliesPerWeek: 7,
            maxRepostsPerWeek: 7,
            maxLikesPerWeek: 7,
            maxQuotesPerWeek: 7,
            timelines: [
              {
                name: "home",
                enabled: true,
              },
              {
                name: "following",
                enabled: true,
              },
            ],
            allowedLanguages: ["en"],
          }
        : platform === "linkedin"
          ? {
              client: "linkedin",
              postBehavior: "approval",
              replyBehavior: "approval",
              reactionBehavior: "approval",
              canPostImages: true,
              maxPostsPerWeek: 7,
              maxRepliesPerWeek: 7,
              maxReactionsPerWeek: 7,
            }
          : {
              client: "reddit",
              postBehavior: "approval",
              commentBehavior: "approval",
              upvoteBehavior: "approval",
              maxPostsPerDay: 3,
              maxPostsPerWeek: 21,
              maxCommentsPerDay: 5,
              maxCommentsPerWeek: 35,
              maxUpvotesPerDay: 10,
              maxUpvotesPerWeek: 70,
              targetSubreddits: ["AskReddit", "technology", "programming"],
              karmaTargets: {
                beginner: ["AskReddit", "CasualConversation"],
                primary: ["technology", "programming"],
              },
              minKarmaToEngage: 10,
              avoidNSFW: true,
              engagementLevel: "medium",
            }

    const [newAgent] = await db
      .insert(agentsTable)
      .values({
        name: `New ${platform} Agent`,
        status: "stopped",
        type: "agency",
        isDraft: true,
        client: platform,
        agencyBucketId: agencyBucketId,
      })
      .returning({ id: agentsTable.id })

    agentId = newAgent.id

    await db.insert(agentSettingsTable).values({
      agentId: newAgent.id,
      settings,
    })
  }

  const token = crypto.randomBytes(32).toString("base64url")
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 14)

  const [invite] = await db
    .insert(agencyInvitesTable)
    .values({
      agencyId: agencyId,
      agencyBucketId: agencyBucketId,
      email: email.toLowerCase().trim(),
      platform: platform,
      inviteType: inviteType as any,
      token: token,
      expiresAt: expiresAt,
      createdBy: userId,
      agentId: agentId,
    })
    .returning()

  return invite
}

export async function listAgencyInvitesUtil(userId: string) {
  const { agencyId } = await validateAgencyInviteAccess(userId)

  const invites = await db.query.agencyInvitesTable.findMany({
    where: eq(agencyInvitesTable.agencyId, agencyId),
    orderBy: (invites, { desc }) => [desc(invites.createdAt)],
    with: {
      agencyBucket: {
        columns: {
          id: true,
          name: true,
        },
      },
      createdByUser: true,
      acceptedByUser: true,
    },
  })

  return invites
}

export async function resendAgencyInviteUtil(userId: string, inviteId: string) {
  const { agencyId } = await validateAgencyInviteAccess(userId)

  const invite = await db.query.agencyInvitesTable.findFirst({
    where: eq(agencyInvitesTable.id, inviteId),
  })

  if (!invite) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Invite not found",
    })
  }

  if (invite.agencyId !== agencyId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have permission to resend this invite",
    })
  }

  if (invite.status !== "pending") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Can only resend pending invites",
    })
  }

  const newToken = crypto.randomBytes(32).toString("base64url")
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 14)

  const [updatedInvite] = await db
    .update(agencyInvitesTable)
    .set({
      token: newToken,
      expiresAt: expiresAt,
    })
    .where(eq(agencyInvitesTable.id, inviteId))
    .returning()

  return updatedInvite
}

export async function cancelAgencyInviteUtil(userId: string, inviteId: string) {
  const { agencyId } = await validateAgencyInviteAccess(userId)

  const invite = await db.query.agencyInvitesTable.findFirst({
    where: eq(agencyInvitesTable.id, inviteId),
  })

  if (!invite) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Invite not found",
    })
  }

  if (invite.agencyId !== agencyId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have permission to cancel this invite",
    })
  }

  if (invite.status === "accepted") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Cannot cancel an accepted invite",
    })
  }

  await db.delete(agencyInvitesTable).where(eq(agencyInvitesTable.id, inviteId))

  return { success: true }
}
