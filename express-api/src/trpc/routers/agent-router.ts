import { agentMetricsTable, agentsTable, dailyTopicsTable, db, eq } from "@squib/db"
import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { asc } from "drizzle-orm"
import { z } from "zod"
import validateAgentAccess from "../../utils/validateAgentAccess"

export const agentRouter = router({
  getKnowledgeData: protectedProcedure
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

      const agent = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, input.agentId),
        with: {
          settings: true,
          credentials: true,
          logs: true,
          character: true,
          images: true,
          documents: true,
          videos: true,
          agencyBucket: {
            with: {
              users: true,
            },
          },
        },
      })

      if (!agent) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Agent not found" })
      }

      return {
        agentData: agent,
        userId: ctx.userId,
      }
    }),

  getChartData: protectedProcedure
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

      const agent = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, input.agentId),
      })

      if (!agent || !agent.credentialsId) {
        return { data: [] }
      }

      // last 4 weeks of data (112 data points = 4 weeks * 7 days * 4 times per day)
      const chartData = await db.query.agentMetricsTable.findMany({
        where: eq(agentMetricsTable.credentialsId, agent.credentialsId),
        orderBy: [asc(agentMetricsTable.time)],
        limit: 112,
      })

      return { data: chartData }
    }),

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
