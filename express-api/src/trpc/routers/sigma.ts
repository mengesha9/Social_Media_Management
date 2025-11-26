import { router, protectedProcedure } from "@squib/trpc"
import { z } from "zod"
import {
  startAgent,
  stopAgent,
  restartAgent,
  validateCredentials,
} from "../../sigma/sigma-utils"

export const sigmaRouter = router({
  startAgent: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await startAgent(input, ctx)
    }),

  stopAgent: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await stopAgent(input, ctx)
    }),

  restartAgent: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await restartAgent(input, ctx)
    }),

  validateCredentials: protectedProcedure
    .input(
      z.object({
        client: z.literal("twitter"),
        username: z.string(),
        password: z.string(),
        email: z.string(),
        cookieData: z.any().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await validateCredentials(input, ctx)
    }),
})
