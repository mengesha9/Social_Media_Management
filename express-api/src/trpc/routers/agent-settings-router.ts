import {
  agentSettingsTable,
  agentsTable,
  charactersTable,
  db,
  eq,
  LinkedinAgentSettings,
  TwitterAgentSettings,
} from "@squib/db"
import logger from "@squib/logger"
import {
  applyPendingSettingsNowSchema,
  cancelPendingSettingsSchema,
  getPendingSettingsSchema,
  updateAgentSettingsSchema,
} from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { restartAgent } from "../../sigma/sigma-utils"
import {
  applyPendingSettings,
  cancelPendingSettings,
  canUpdateSettings,
  getPendingSettings,
  queueSettingsForNextStart,
} from "../../utils/agent-settings-helpers"
import validateAgentAccess from "../../utils/validateAgentAccess"

export const agentSettingsRouter = router({
  updateSettings: protectedProcedure
    .input(updateAgentSettingsSchema)
    .mutation(async ({ ctx, input }) => {
      const { agentId, settingsType, settings, restartPreference } = input

      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in to update agent settings",
        })
      }

      const canAccess = await validateAgentAccess(agentId, ctx.userId, "admin")
      if (!canAccess) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have permission to modify this agent's settings",
        })
      }

      const { canUpdate, agentStatus, requiresRestart, message } = await canUpdateSettings(agentId)

      if (!canUpdate) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: message || "Cannot update settings at this time",
        })
      }

      try {
        // Handle starting agents - queue settings immediately
        if (agentStatus === "starting") {
          await queueSettingsForNextStart(agentId, settingsType, settings)
          return {
            success: true,
            message: "Settings queued. Will apply when agent finishes starting.",
            requiresRestart: false,
            agentStatus: "starting",
            hasPendingSettings: true,
          }
        }

        // Handle running agents based on restart preference
        if (agentStatus === "running") {
          if (restartPreference === "now") {
            // Apply settings immediately and restart
            if (settingsType === "character") {
              const agent = await db.query.agentsTable.findFirst({
                where: eq(agentsTable.id, agentId),
              })

              if (!agent?.characterId) {
                throw new TRPCError({
                  code: "NOT_FOUND",
                  message: "Character not found for this agent",
                })
              }

              await db
                .update(charactersTable)
                .set(settings)
                .where(eq(charactersTable.id, agent.characterId))
            } else {
              const agentSettings = await db.query.agentSettingsTable.findFirst({
                where: eq(agentSettingsTable.agentId, agentId),
              })

              if (!agentSettings) {
                throw new TRPCError({
                  code: "NOT_FOUND",
                  message: "Agent settings not found",
                })
              }

              const currentSettings = agentSettings.settings as Record<string, any>
              const newSettings = settings as Record<string, any>

              const updatedSettings = {
                ...currentSettings,
                ...newSettings,
              } as TwitterAgentSettings | LinkedinAgentSettings

              await db
                .update(agentSettingsTable)
                .set({ settings: updatedSettings })
                .where(eq(agentSettingsTable.agentId, agentId))
            }

            await restartAgent({ id: agentId }, ctx)
            return {
              success: true,
              message: "Settings saved. Agent is restarting...",
              requiresRestart: true,
              agentStatus: "running",
              restarted: true,
            }
          }

          if (restartPreference === "later") {
            // Queue settings for next start
            await queueSettingsForNextStart(agentId, settingsType, settings)
            return {
              success: true,
              message: "Settings queued. Will apply on next agent start.",
              requiresRestart: false,
              agentStatus: "running",
              hasPendingSettings: true,
            }
          }

          // Default for running agents - just indicate restart needed
          return {
            success: true,
            message: "Settings saved. Restart required to apply changes.",
            requiresRestart: true,
            agentStatus: "running",
          }
        }

        // Handle stopped agents - save settings directly
        if (settingsType === "character") {
          const agent = await db.query.agentsTable.findFirst({
            where: eq(agentsTable.id, agentId),
          })

          if (!agent?.characterId) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Character not found for this agent",
            })
          }

          await db
            .update(charactersTable)
            .set(settings)
            .where(eq(charactersTable.id, agent.characterId))
        } else {
          const agentSettings = await db.query.agentSettingsTable.findFirst({
            where: eq(agentSettingsTable.agentId, agentId),
          })

          if (!agentSettings) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Agent settings not found",
            })
          }

          const currentSettings = agentSettings.settings as Record<string, any>
          const newSettings = settings as Record<string, any>

          const updatedSettings = {
            ...currentSettings,
            ...newSettings,
          } as TwitterAgentSettings | LinkedinAgentSettings

          await db
            .update(agentSettingsTable)
            .set({ settings: updatedSettings })
            .where(eq(agentSettingsTable.agentId, agentId))
        }

        return {
          success: true,
          message: "Settings saved successfully. Changes will apply when agent starts.",
          requiresRestart: false,
          agentStatus: "stopped",
        }
      } catch (error) {
        logger.error("Failed to update agent settings", { agentId, settingsType, error })

        if (error instanceof TRPCError) {
          throw error
        }

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: error instanceof Error ? error.message : "Failed to update settings",
        })
      }
    }),

  getPendingSettings: protectedProcedure
    .input(getPendingSettingsSchema)
    .query(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      const canAccess = await validateAgentAccess(input.agentId, ctx.userId, "member")
      if (!canAccess) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have permission to view this agent's settings",
        })
      }

      const pendingSettings = await getPendingSettings(input.agentId)
      return pendingSettings
    }),

  cancelPendingSettings: protectedProcedure
    .input(cancelPendingSettingsSchema)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      const canAccess = await validateAgentAccess(input.agentId, ctx.userId, "admin")
      if (!canAccess) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have permission to modify this agent's settings",
        })
      }

      await cancelPendingSettings(input.agentId)
      return { success: true, message: "Pending settings cancelled" }
    }),

  applyPendingSettingsNow: protectedProcedure
    .input(applyPendingSettingsNowSchema)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in",
        })
      }

      const canAccess = await validateAgentAccess(input.agentId, ctx.userId, "admin")
      if (!canAccess) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have permission to modify this agent's settings",
        })
      }

      const agent = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, input.agentId),
      })

      if (!agent) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Agent not found",
        })
      }

      if (agent.status !== "running") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Agent must be running to apply pending settings immediately",
        })
      }

      await applyPendingSettings(input.agentId)

      await restartAgent({ id: input.agentId }, ctx)

      return {
        success: true,
        message: "Pending settings applied. Agent is restarting...",
      }
    }),
})
