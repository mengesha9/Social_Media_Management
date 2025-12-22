import logger from "@squib/logger"
import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import {
  cancelAgencyInviteUtil,
  createAgencyInviteUtil,
  listAgencyInvitesUtil,
  resendAgencyInviteUtil,
  validateAgencyInviteAccess,
  type AgencyInviteType,
} from "../../agency/agency-invite-utils"
import { sendAgencyInviteEmail } from "../../agency/send-invite-email"

const inviteTypeEnum = z.enum([
  "onboarding_oauth_dashboard",
  "onboarding_oauth",
  "oauth_dashboard",
  "oauth_only",
  "onboarding_only",
])

export const agencyRouter = router({
  createInvite: protectedProcedure
    .input(
      z.object({
        email: z.string().email(),
        platform: z.enum(["twitter", "linkedin", "reddit"]),
        inviteType: inviteTypeEnum,
        agencyBucketId: z.string().uuid(),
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
        const invite = await createAgencyInviteUtil(
          ctx.userId,
          input.email,
          input.platform,
          input.inviteType as AgencyInviteType,
          input.agencyBucketId,
        )

        sendAgencyInviteEmail(invite.id).catch((error) => {
          logger.error("Failed to send invite email:", error)
        })

        return {
          success: true,
          invite: {
            id: invite.id,
            token: invite.token,
            email: invite.email,
            platform: invite.platform,
            inviteType: invite.inviteType,
            expiresAt: invite.expiresAt,
          },
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create invite",
        })
      }
    }),

  listInvites: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.userId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "You must be logged in",
      })
    }

    try {
      const invites = await listAgencyInvitesUtil(ctx.userId)
      return {
        success: true,
        invites,
      }
    } catch (error) {
      if (error instanceof TRPCError) {
        throw error
      }
      logger.error("[agencyRouter.listInvites] Error:", error)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to list invites",
      })
    }
  }),

  resendInvite: protectedProcedure
    .input(z.object({ inviteId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        const invite = await resendAgencyInviteUtil(ctx.userId, input.inviteId)

        sendAgencyInviteEmail(invite.id).catch((error) => {
          logger.error("Failed to send invite email:", error)
        })

        return {
          success: true,
          invite: {
            id: invite.id,
            token: invite.token,
            email: invite.email,
            platform: invite.platform,
            inviteType: invite.inviteType,
            expiresAt: invite.expiresAt,
          },
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to resend invite",
        })
      }
    }),

  cancelInvite: protectedProcedure
    .input(z.object({ inviteId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        await cancelAgencyInviteUtil(ctx.userId, input.inviteId)
        return {
          success: true,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to cancel invite",
        })
      }
    }),

  sendInviteEmail: protectedProcedure
    .input(z.object({ inviteId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      try {
        await validateAgencyInviteAccess(ctx.userId)

        const result = await sendAgencyInviteEmail(input.inviteId)
        if (!result.success) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: result.error || "Failed to send invite email",
          })
        }

        return {
          success: true,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        logger.error("Error:", error)
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to send invite email",
        })
      }
    }),
})
