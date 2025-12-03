import {
  generateDocumentSummarySchema,
  generateImageSchema,
  generateImageSummarySchema,
} from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import {
  handleGenerateDocumentSummary,
  handleGenerateImage,
  handleGenerateImageSummary,
} from "../../delta/delta-utils"

export const deltaRouter = router({
  generateImageSummary: protectedProcedure
    .input(generateImageSummarySchema)
    .mutation(async ({ ctx, input }) => {
      return await handleGenerateImageSummary(input, ctx)
    }),

  generateDocumentSummary: protectedProcedure
    .input(generateDocumentSummarySchema)
    .mutation(async ({ ctx, input }) => {
      return await handleGenerateDocumentSummary(input, ctx)
    }),

  generateImage: protectedProcedure.input(generateImageSchema).mutation(async ({ ctx, input }) => {
    return await handleGenerateImage(input, ctx)
  }),
})
