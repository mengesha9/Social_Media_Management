import { router, protectedProcedure } from "@squib/trpc"
import {
  startAgentSchema,
  stopAgentSchema,
  restartAgentSchema,
  validateCredentialsSchema,
  getAgentStatusSchema,
  createPostSchema,
  generateReplyVariationsSchema,
  generateQuoteVariationsSchema,
} from "@squib/schemas"
import {
  startAgent,
  stopAgent,
  restartAgent,
  validateCredentials,
  getAgentStatus,
  createPost,
  generateReplyVariations,
  generateQuoteVariations,
} from "../../sigma/sigma-utils"

export const sigmaRouter = router({
  getAgentStatus: protectedProcedure.input(getAgentStatusSchema).query(async ({ ctx, input }) => {
    return await getAgentStatus(input, ctx)
  }),
  startAgent: protectedProcedure.input(startAgentSchema).mutation(async ({ ctx, input }) => {
    return await startAgent(input, ctx)
  }),

  stopAgent: protectedProcedure.input(stopAgentSchema).mutation(async ({ ctx, input }) => {
    return await stopAgent(input, ctx)
  }),

  restartAgent: protectedProcedure.input(restartAgentSchema).mutation(async ({ ctx, input }) => {
    return await restartAgent(input, ctx)
  }),

  validateCredentials: protectedProcedure
    .input(validateCredentialsSchema)
    .mutation(async ({ ctx, input }) => {
      return await validateCredentials(input, ctx)
    }),

  createPost: protectedProcedure.input(createPostSchema).mutation(async ({ ctx, input }) => {
    return await createPost(input, ctx)
  }),

  generateReplyVariations: protectedProcedure
    .input(generateReplyVariationsSchema)
    .mutation(async ({ ctx, input }) => {
      return await generateReplyVariations(input, ctx)
    }),

  generateQuoteVariations: protectedProcedure
    .input(generateQuoteVariationsSchema)
    .mutation(async ({ ctx, input }) => {
      return await generateQuoteVariations(input, ctx)
    }),
})
