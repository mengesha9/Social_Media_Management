import { router, publicProcedure } from "@squib/trpc"
import { actionsRouter } from "./routers/actions-router"
import { adminRouter } from "./routers/admin-router"
import { sigmaRouter } from "./routers/sigma-router"
import { deltaRouter } from "./routers/delta-router"

/**
 * Main tRPC router
 * Sub-routers will be added here as we migrate routes
 */
export const appRouter = router({
  test: publicProcedure.query(({ ctx }) => {
    if (ctx.userId) {
      return {
        success: true,
        user: {
          id: ctx.userId,
          email: ctx.email,
          isAdmin: ctx.isAdmin,
        },
      }
    }

    return {
      success: true,
      user: null,
    }
  }),
  actions: actionsRouter,
  admin: adminRouter,
  sigma: sigmaRouter,
  delta: deltaRouter,
})

export type AppRouter = typeof appRouter
