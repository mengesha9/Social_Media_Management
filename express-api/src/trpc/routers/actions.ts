import { router, protectedProcedure } from "@squib/trpc"
import { z } from "zod"
import {
  approveAction,
  updateActionStatus,
  getScheduledActions,
  getActionInfo,
  getAgentTimezone,
} from "../../actions/actions-utils"
import { actionStatusEnum } from "@squib/db"

const lengthOverrideSchema = z.object({
  min: z.number(),
  max: z.number(),
})

export const actionsRouter = router({
  approve: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        time: z.union([z.string(), z.literal("instant"), z.literal("auto")]).optional(),
        lengthOverride: lengthOverrideSchema.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await approveAction(input, ctx)
    }),

  updateStatus: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        status: z.enum(actionStatusEnum.enumValues),
        postAt: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await updateActionStatus(input, ctx)
    }),

  getScheduled: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      return await getScheduledActions(input, ctx)
    }),

  getInfo: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      return await getActionInfo(input, ctx)
    }),

  getTimezone: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      return await getAgentTimezone(input, ctx)
    }),
})
