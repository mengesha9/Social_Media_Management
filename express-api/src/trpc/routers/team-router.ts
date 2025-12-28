import logger from "@squib/logger"
import { protectedProcedure, publicProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import {
  acceptTeamInviteUtil,
  validateTeamInviteByToken,
} from "../../team/accept-team-invite-utils"
import { sendTeamInviteEmail } from "../../team/send-team-invite-email"
import {
  cancelTeamInviteUtil,
  createTeamInviteUtil,
  listTeamInvitesUtil,
  listTeamMembersUtil,
  removeTeamMemberUtil,
  resendTeamInviteUtil,
  updateTeamMemberBucketsUtil,
  updateTeamMemberRoleUtil,
} from "../../team/team-utils"

export const teamRouter = router({
  inviteTeamMember: protectedProcedure
    .input(
      z.object({
        email: z.string().email(),
        role: z.enum(["admin", "member", "viewer"]),
        bucketIds: z.array(z.string().uuid()).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        const { invite, bucketIds } = await createTeamInviteUtil(
          ctx.userId,
          input.email,
          input.role,
          input.bucketIds,
        )

        sendTeamInviteEmail(invite.id).catch((error) => {
          logger.error("Failed to send team invite email:", error)
        })

        return {
          success: true,
          invite: {
            id: invite.id,
            token: invite.token,
            email: invite.email,
            role: invite.role,
            expiresAt: invite.expiresAt,
          },
          bucketIds,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error creating team invite:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create team invite",
        })
      }
    }),

  listTeamInvites: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.userId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "You must be logged in",
      })
    }

    try {
      const invites = await listTeamInvitesUtil(ctx.userId)
      return {
        success: true,
        invites,
      }
    } catch (error) {
      if (error instanceof TRPCError) {
        throw error
      }
      logger.error("[teamRouter.listTeamInvites] Error:", error)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to list team invites",
      })
    }
  }),

  listTeamMembers: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.userId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "You must be logged in",
      })
    }

    try {
      const members = await listTeamMembersUtil(ctx.userId)
      return {
        success: true,
        members,
      }
    } catch (error) {
      if (error instanceof TRPCError) {
        throw error
      }
      logger.error("[teamRouter.listTeamMembers] Error:", error)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to list team members",
      })
    }
  }),

  updateTeamMemberRole: protectedProcedure
    .input(
      z.object({
        userId: z.string().uuid(),
        role: z.enum(["admin", "member", "viewer"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        await updateTeamMemberRoleUtil(ctx.userId, input.userId, input.role)
        return {
          success: true,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error updating team member role:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update team member role",
        })
      }
    }),

  updateTeamMemberBuckets: protectedProcedure
    .input(
      z.object({
        userId: z.string().uuid(),
        bucketIds: z.array(z.string().uuid()),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        await updateTeamMemberBucketsUtil(ctx.userId, input.userId, input.bucketIds)
        return {
          success: true,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error updating team member buckets:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update team member buckets",
        })
      }
    }),

  removeTeamMember: protectedProcedure
    .input(
      z.object({
        userId: z.string().uuid(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        await removeTeamMemberUtil(ctx.userId, input.userId)
        return {
          success: true,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error removing team member:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to remove team member",
        })
      }
    }),

  resendTeamInvite: protectedProcedure
    .input(z.object({ inviteId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        const invite = await resendTeamInviteUtil(ctx.userId, input.inviteId)

        sendTeamInviteEmail(invite.id).catch((error) => {
          logger.error("Failed to send team invite email:", error)
        })

        return {
          success: true,
          invite: {
            id: invite.id,
            token: invite.token,
            email: invite.email,
            role: invite.role,
            expiresAt: invite.expiresAt,
          },
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error resending team invite:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to resend team invite",
        })
      }
    }),

  cancelTeamInvite: protectedProcedure
    .input(z.object({ inviteId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        await cancelTeamInviteUtil(ctx.userId, input.inviteId)
        return {
          success: true,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error canceling team invite:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to cancel team invite",
        })
      }
    }),

  validateTeamInvite: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      try {
        const invite = await validateTeamInviteByToken(input.token)
        return {
          success: true,
          invite: {
            id: invite.id,
            email: invite.email,
            role: invite.role,
            agencyName: invite.agency.name,
            expiresAt: invite.expiresAt,
          },
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error validating team invite:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to validate team invite",
        })
      }
    }),

  acceptTeamInvite: protectedProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        const { agencyId } = await acceptTeamInviteUtil(input.token, ctx.userId)
        return {
          success: true,
          agencyId,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error accepting team invite:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to accept team invite",
        })
      }
    }),
})
