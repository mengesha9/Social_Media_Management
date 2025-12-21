import {
  createPostSchema,
  generateDMVariationsSchema,
  generateQuoteVariationsSchema,
  generateReplyVariationsSchema,
  getAgentStatusSchema,
  restartAgentSchema,
  startAgentSchema,
  stopAgentSchema,
  validateCredentialsSchema,
} from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import {
  createPost,
  generateDMVariations,
  generateQuoteVariations,
  generateReplyVariations,
  getAgentStatus,
  restartAgent,
  startAgent,
  stopAgent,
  validateCredentials,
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

  generateDMVariations: protectedProcedure
    .input(generateDMVariationsSchema)
    .mutation(async ({ ctx, input }) => {
      return await generateDMVariations(input, ctx)
    }),
})
