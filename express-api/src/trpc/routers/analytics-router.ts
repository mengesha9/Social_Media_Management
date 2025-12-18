import { getCadenceSchema, recomputeCadenceSchema } from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import { getCadence, recomputeCadence } from "../../analytics/analytics-utils"

export const analyticsRouter = router({
  getCadence: protectedProcedure.input(getCadenceSchema).query(async ({ ctx, input }) => {
    return await getCadence(input, ctx)
  }),

  recomputeCadence: protectedProcedure
    .input(recomputeCadenceSchema)
    .mutation(async ({ ctx, input }) => {
      return await recomputeCadence(input, ctx)
    }),
})
