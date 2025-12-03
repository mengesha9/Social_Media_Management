import { router, protectedProcedure } from "@squib/trpc"
import {
  approveAction,
  updateActionStatus,
  getScheduledActions,
  getActionInfo,
  getAgentTimezone,
  flagAction,
  resolveFlaggedAction,
  regenerateAction,
  rewriteText,
  cancelScheduledAction,
  rejectAction,
} from "../../actions/actions-utils"
import {
  getScheduledActionsSchema,
  getActionInfoSchema,
  getAgentTimezoneSchema,
  approveActionSchema,
  updateActionStatusSchema,
  flagActionSchema,
  resolveFlaggedActionSchema,
  regenerateActionSchema,
  rewriteTextSchema,
  cancelScheduledActionSchema,
  rejectActionSchema,
} from "@squib/schemas"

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
