import { db, eq, globalSettingsTable, userMetadataTable, usersTable } from "@squib/db"
import { adminProcedure, protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { startAgentAdmin, stopAgentAdmin } from "../../admin/admin-utils"

const quietHoursConfigSchema = z.object({
  enabled: z.boolean(),
  start: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  end: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  inheritGlobal: z.boolean(),
})

const globalQuietHoursSchema = z.object({
  start: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  end: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
})

export const quietHoursRouter = router({
  getQuietHours: protectedProcedure.query(async ({ ctx }) => {
    const userMetadata = await db.query.userMetadataTable.findFirst({
      where: eq(userMetadataTable.userId, ctx.userId),
      columns: {
        quietHoursEnabled: true,
        quietHoursStart: true,
        quietHoursEnd: true,
        quietHoursInheritGlobal: true,
      },
    })

    if (!userMetadata) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "User metadata not found",
      })
    }

    return {
      enabled: userMetadata.quietHoursEnabled,
      start: userMetadata.quietHoursStart,
      end: userMetadata.quietHoursEnd,
      inheritGlobal: userMetadata.quietHoursInheritGlobal,
    }
  }),

  updateQuietHours: protectedProcedure
    .input(quietHoursConfigSchema)
    .mutation(async ({ ctx, input }) => {
      await db
        .update(userMetadataTable)
        .set({
          quietHoursEnabled: input.enabled,
          quietHoursStart: input.start,
          quietHoursEnd: input.end,
          quietHoursInheritGlobal: input.inheritGlobal,
          updatedAt: new Date(),
        })
        .where(eq(userMetadataTable.userId, ctx.userId))

      return { success: true }
    }),

  resetToGlobalDefaults: protectedProcedure.mutation(async ({ ctx }) => {
    const globalSettings = await db.query.globalSettingsTable.findFirst({
      where: eq(globalSettingsTable.key, "quiet_hours_defaults"),
    })

    if (!globalSettings) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Global quiet hours settings not found",
      })
    }

    const defaults = globalSettings.value as { start: string; end: string }

    await db
      .update(userMetadataTable)
      .set({
        quietHoursStart: defaults.start,
        quietHoursEnd: defaults.end,
        quietHoursInheritGlobal: true,
        updatedAt: new Date(),
      })
      .where(eq(userMetadataTable.userId, ctx.userId))

    return { success: true }
  }),

  getGlobalDefaults: adminProcedure.query(async () => {
    const globalSettings = await db.query.globalSettingsTable.findFirst({
      where: eq(globalSettingsTable.key, "quiet_hours_defaults"),
    })

    if (!globalSettings) {
      return {
        start: "02:00",
        end: "05:00",
      }
    }

    return globalSettings.value as { start: string; end: string }
  }),

  updateGlobalDefaults: adminProcedure.input(globalQuietHoursSchema).mutation(async ({ input }) => {
    const existing = await db.query.globalSettingsTable.findFirst({
      where: eq(globalSettingsTable.key, "quiet_hours_defaults"),
    })

    if (existing) {
      await db
        .update(globalSettingsTable)
        .set({
          value: { start: input.start, end: input.end },
          updatedAt: new Date(),
        })
        .where(eq(globalSettingsTable.key, "quiet_hours_defaults"))
    } else {
      await db.insert(globalSettingsTable).values({
        key: "quiet_hours_defaults",
        value: { start: input.start, end: input.end },
        description: "Global default quiet hours for all users",
      })
    }

    await db
      .update(userMetadataTable)
      .set({
        quietHoursStart: input.start,
        quietHoursEnd: input.end,
        updatedAt: new Date(),
      })
      .where(eq(userMetadataTable.quietHoursInheritGlobal, true))

    return { success: true }
  }),

  getAllUsersQuietHours: adminProcedure.query(async () => {
    const allUsers = await db
      .select({
        userId: userMetadataTable.userId,
        email: usersTable.email,
        quietHoursEnabled: userMetadataTable.quietHoursEnabled,
        quietHoursStart: userMetadataTable.quietHoursStart,
        quietHoursEnd: userMetadataTable.quietHoursEnd,
        quietHoursInheritGlobal: userMetadataTable.quietHoursInheritGlobal,
        timezone: userMetadataTable.timezone,
        agencyId: usersTable.agencyId,
      })
      .from(userMetadataTable)
      .innerJoin(usersTable, eq(userMetadataTable.userId, usersTable.id))
      .orderBy(usersTable.email)

    const usersWithAgentCount = await Promise.all(
      allUsers.map(async (user) => {
        const ownedAgents = await db.query.agentsTable.findMany({
          where: (agents, { eq }) => eq(agents.userId, user.userId),
        })

        const runningOwnedAgents = ownedAgents.filter((agent) => agent.status === "running")

        let managedAgentCount = 0
        let runningManagedAgentCount = 0

        if (user.agencyId) {
          const agencyId = user.agencyId

          const agencyBuckets = await db.query.agencyBucketsTable.findMany({
            where: (buckets, { eq }) => eq(buckets.agencyId, agencyId),
          })

          for (const bucket of agencyBuckets) {
            const bucketAgents = await db.query.agentsTable.findMany({
              where: (agents, { and, eq, ne }) =>
                and(eq(agents.agencyBucketId, bucket.id), ne(agents.userId, user.userId)),
            })
            managedAgentCount += bucketAgents.length
            runningManagedAgentCount += bucketAgents.filter(
              (agent) => agent.status === "running",
            ).length
          }
        }

        const clientAgentAccess = await db.query.clientAgentAccessTable.findMany({
          where: (access, { eq }) => eq(access.userId, user.userId),
        })
        managedAgentCount += clientAgentAccess.length

        return {
          userId: user.userId,
          email: user.email,
          quietHoursEnabled: user.quietHoursEnabled,
          quietHoursStart: user.quietHoursStart,
          quietHoursEnd: user.quietHoursEnd,
          quietHoursInheritGlobal: user.quietHoursInheritGlobal,
          timezone: user.timezone,
          ownedAgentCount: ownedAgents.length,
          managedAgentCount,
          totalAgentCount: ownedAgents.length + managedAgentCount,
          runningOwnedAgentCount: runningOwnedAgents.length,
          runningManagedAgentCount,
          totalRunningAgentCount: runningOwnedAgents.length + runningManagedAgentCount,
          hasAgency: !!user.agencyId,
        }
      }),
    )

    return usersWithAgentCount
  }),

  updateUserQuietHours: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        enabled: z.boolean(),
        start: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
        end: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
        inheritGlobal: z.boolean(),
      }),
    )
    .mutation(async ({ input }) => {
      await db
        .update(userMetadataTable)
        .set({
          quietHoursEnabled: input.enabled,
          quietHoursStart: input.start,
          quietHoursEnd: input.end,
          quietHoursInheritGlobal: input.inheritGlobal,
          updatedAt: new Date(),
        })
        .where(eq(userMetadataTable.userId, input.userId))

      return { success: true }
    }),

  toggleUserQuietHours: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        enabled: z.boolean(),
      }),
    )
    .mutation(async ({ input }) => {
      await db
        .update(userMetadataTable)
        .set({
          quietHoursEnabled: input.enabled,
          updatedAt: new Date(),
        })
        .where(eq(userMetadataTable.userId, input.userId))

      return { success: true }
    }),

  stopAllUserAgents: adminProcedure
    .input(
      z.object({
        userId: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const agents = await db.query.agentsTable.findMany({
        where: (agents, { eq }) => eq(agents.userId, input.userId),
      })

      const runningAgents = agents.filter((agent) => agent.status === "running")

      if (runningAgents.length === 0) {
        return { success: true, stopped: 0 }
      }

      const results = await Promise.allSettled(
        runningAgents.map((agent) => stopAgentAdmin({ id: agent.id }, ctx)),
      )

      const successCount = results.filter((r) => r.status === "fulfilled").length

      return { success: true, stopped: successCount, total: runningAgents.length }
    }),

  startAllUserAgents: adminProcedure
    .input(
      z.object({
        userId: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const agents = await db.query.agentsTable.findMany({
        where: (agents, { eq }) => eq(agents.userId, input.userId),
      })

      const stoppedAgents = agents.filter((agent) => agent.status === "stopped")

      if (stoppedAgents.length === 0) {
        return { success: true, started: 0 }
      }

      const results = await Promise.allSettled(
        stoppedAgents.map((agent) => startAgentAdmin({ id: agent.id }, ctx)),
      )

      const successCount = results.filter((r) => r.status === "fulfilled").length

      return { success: true, started: successCount, total: stoppedAgents.length }
    }),
})
