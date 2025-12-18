import {
  approveActionSchema,
  autoScheduleSchema,
  cancelScheduledActionSchema,
  flagActionSchema,
  getActionInfoSchema,
  getAgentTimezoneSchema,
  getScheduledActionsSchema,
  regenerateActionSchema,
  rejectActionSchema,
  resolveFlaggedActionSchema,
  rewriteTextSchema,
  updateActionStatusSchema,
} from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import {
  approveAction,
  autoSchedule,
  cancelScheduledAction,
  flagAction,
  getActionInfo,
  getAgentTimezone,
  getScheduledActions,
  regenerateAction,
  rejectAction,
  resolveFlaggedAction,
  rewriteText,
  updateActionStatus,
} from "../../actions/actions-utils"

export const actionsRouter = router({
  approve: protectedProcedure.input(approveActionSchema).mutation(async ({ ctx, input }) => {
    return await approveAction(input, ctx)
  }),

  updateStatus: protectedProcedure
    .input(updateActionStatusSchema)
    .mutation(async ({ ctx, input }) => {
      return await updateActionStatus(input, ctx)
    }),

  getScheduled: protectedProcedure
    .input(getScheduledActionsSchema)
    .query(async ({ ctx, input }) => {
      return await getScheduledActions(input, ctx)
    }),

  getInfo: protectedProcedure.input(getActionInfoSchema).query(async ({ ctx, input }) => {
    return await getActionInfo(input, ctx)
  }),

  getTimezone: protectedProcedure.input(getAgentTimezoneSchema).query(async ({ ctx, input }) => {
    return await getAgentTimezone(input, ctx)
  }),

  autoSchedule: protectedProcedure.input(autoScheduleSchema).mutation(async ({ ctx, input }) => {
    return await autoSchedule(input, ctx)
  }),

  flag: protectedProcedure.input(flagActionSchema).mutation(async ({ ctx, input }) => {
    return await flagAction(input, ctx)
  }),

  resolveFlag: protectedProcedure
    .input(resolveFlaggedActionSchema)
    .mutation(async ({ ctx, input }) => {
      return await resolveFlaggedAction(input, ctx)
    }),

  regenerate: protectedProcedure.input(regenerateActionSchema).mutation(async ({ ctx, input }) => {
    return await regenerateAction(input, ctx)
  }),

  rewriteText: protectedProcedure.input(rewriteTextSchema).mutation(async ({ ctx, input }) => {
    return await rewriteText(input, ctx)
  }),

  cancelScheduled: protectedProcedure
    .input(cancelScheduledActionSchema)
    .mutation(async ({ ctx, input }) => {
      return await cancelScheduledAction(input, ctx)
    }),

  reject: protectedProcedure.input(rejectActionSchema).mutation(async ({ ctx, input }) => {
    return await rejectAction(input, ctx)
  }),
})
