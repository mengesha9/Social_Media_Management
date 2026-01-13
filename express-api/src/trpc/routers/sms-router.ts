import {
  agentSmsSettingsTable,
  agentsTable,
  and,
  db,
  desc,
  eq,
  inArray,
  smsLogsTable,
} from "@squib/db"
import { logger } from "@squib/logger"
import { getSmsSettingsSchema, updateSmsSettingsSchema } from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { z } from "zod"

export const smsRouter = router({
  getSettings: protectedProcedure.input(getSmsSettingsSchema).query(async ({ input, ctx }) => {
    const agent = await db.query.agentsTable.findFirst({
      where: and(eq(agentsTable.id, input.agentId), eq(agentsTable.userId, ctx.userId)),
    })

    if (!agent) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Agent not found" })
    }

    let settings = await db.query.agentSmsSettingsTable.findFirst({
      where: eq(agentSmsSettingsTable.agentId, input.agentId),
    })

    if (!settings) {
      const [newSettings] = await db
        .insert(agentSmsSettingsTable)
        .values({
          agentId: input.agentId,
          enabled: false,
          phoneNumbers: [],
        })
        .returning()

      settings = newSettings
    }

    return settings
  }),

  updateSettings: protectedProcedure
    .input(updateSmsSettingsSchema)
    .mutation(async ({ input, ctx }) => {
      const agent = await db.query.agentsTable.findFirst({
        where: and(eq(agentsTable.id, input.agentId), eq(agentsTable.userId, ctx.userId)),
      })

      if (!agent) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Agent not found" })
      }

      const existingSettings = await db.query.agentSmsSettingsTable.findFirst({
        where: eq(agentSmsSettingsTable.agentId, input.agentId),
      })

      if (existingSettings) {
        const [updated] = await db
          .update(agentSmsSettingsTable)
          .set({
            enabled: input.enabled,
            phoneNumbers: input.phoneNumbers,
            notifyPost: input.notifyPost,
            notifyReply: input.notifyReply,
            notifyQuote: input.notifyQuote,
            notifyRepost: input.notifyRepost,
            notifyLike: input.notifyLike,
            notifyDm: input.notifyDm,
            notifyLinkedinPost: input.notifyLinkedinPost,
            notifyLinkedinReply: input.notifyLinkedinReply,
            notifyLinkedinLike: input.notifyLinkedinLike,
            notifyLinkedinRepost: input.notifyLinkedinRepost,
            notifyRedditPost: input.notifyRedditPost,
            notifyRedditComment: input.notifyRedditComment,
            notifyRedditUpvote: input.notifyRedditUpvote,
            notifyRedditDownvote: input.notifyRedditDownvote,
            updatedAt: new Date(),
          })
          .where(eq(agentSmsSettingsTable.id, existingSettings.id))
          .returning()

        logger.info("SMS settings updated", { agentId: input.agentId, userId: ctx.userId })
        return updated
      } else {
        const [created] = await db
          .insert(agentSmsSettingsTable)
          .values({
            agentId: input.agentId,
            enabled: input.enabled,
            phoneNumbers: input.phoneNumbers,
            notifyPost: input.notifyPost,
            notifyReply: input.notifyReply,
            notifyQuote: input.notifyQuote,
            notifyRepost: input.notifyRepost,
            notifyLike: input.notifyLike,
            notifyDm: input.notifyDm,
            notifyLinkedinPost: input.notifyLinkedinPost,
            notifyLinkedinReply: input.notifyLinkedinReply,
            notifyLinkedinLike: input.notifyLinkedinLike,
            notifyLinkedinRepost: input.notifyLinkedinRepost,
            notifyRedditPost: input.notifyRedditPost,
            notifyRedditComment: input.notifyRedditComment,
            notifyRedditUpvote: input.notifyRedditUpvote,
            notifyRedditDownvote: input.notifyRedditDownvote,
          })
          .returning()

        logger.info("SMS settings created", { agentId: input.agentId, userId: ctx.userId })
        return created
      }
    }),

  getSMSLogs: protectedProcedure
    .input(
      z.object({
        agentId: z.string().uuid(),
        limit: z.number().min(1).max(100).default(20),
        offset: z.number().min(0).default(0),
      }),
    )
    .query(async ({ input, ctx }) => {
      const agent = await db.query.agentsTable.findFirst({
        where: and(eq(agentsTable.id, input.agentId), eq(agentsTable.userId, ctx.userId)),
      })

      if (!agent) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Agent not found" })
      }

      const logs = await db.query.smsLogsTable.findMany({
        where: eq(smsLogsTable.agentId, input.agentId),
        orderBy: [desc(smsLogsTable.createdAt)],
        limit: input.limit,
        offset: input.offset,
      })

      return logs
    }),

  getUserPhoneNumbers: protectedProcedure.query(async ({ ctx }) => {
    const userAgents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, ctx.userId),
    })

    const agentIds = userAgents.map((agent) => agent.id)

    if (agentIds.length === 0) {
      return []
    }

    const allSmsSettings = await db.query.agentSmsSettingsTable.findMany({
      where: inArray(agentSmsSettingsTable.agentId, agentIds),
    })

    const phoneNumberSet = new Set<string>()
    for (const settings of allSmsSettings) {
      for (const phoneNumber of settings.phoneNumbers) {
        phoneNumberSet.add(phoneNumber)
      }
    }

    return Array.from(phoneNumberSet).sort()
  }),
})
