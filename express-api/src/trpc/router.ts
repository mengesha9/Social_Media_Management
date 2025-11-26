import { router, publicProcedure } from "@squib/trpc";
import { actionsRouter } from "./routers/actions";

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
      };
    }

    return {
      success: true,
      user: null,
    };
  }),
  actions: actionsRouter,
});

export type AppRouter = typeof appRouter;
