import { dailyTopicsTable, db, eq } from "@squib/db"
import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import validateAgentAccess from "../../utils/validateAgentAccess"

export const agentRouter = router({
  getDailyTopics: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const hasAccess = await validateAgentAccess(input.agentId, ctx.userId, "viewer")
      if (!hasAccess) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" })
      }
      const result = await db
        .select()
        .from(dailyTopicsTable)
        .where(eq(dailyTopicsTable.agentId, input.agentId))
        .limit(1)
      return result[0]?.topics || []
    }),

  setDailyTopics: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
        topics: z.array(
          z.object({
            topic: z.string(),
            expiresAt: z.string(),
          }),
        ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const hasAccess = await validateAgentAccess(input.agentId, ctx.userId, "member")
      if (!hasAccess) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" })
      }
      await db
        .insert(dailyTopicsTable)
        .values({
          agentId: input.agentId,
          topics: input.topics,
        })
        .onConflictDoUpdate({
          target: dailyTopicsTable.agentId,
          set: {
            topics: input.topics,
            updatedAt: new Date(),
          },
        })
      return { success: true }
    }),

  clearDailyTopics: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const hasAccess = await validateAgentAccess(input.agentId, ctx.userId, "member")
      if (!hasAccess) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" })
      }
      await db.delete(dailyTopicsTable).where(eq(dailyTopicsTable.agentId, input.agentId))
      return { success: true }
    }),
})
