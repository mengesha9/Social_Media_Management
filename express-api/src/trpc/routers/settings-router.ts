import { agentsTable, db, eq } from "@squib/db"
import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import validateAgentAccess from "../../utils/validateAgentAccess"

export const settingsRouter = router({
  updateAgentName: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
        name: z.string().min(1, "Name is required"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // For agency agents: requires owner/admin role
      // For personal agents: owner always has access
      const hasAccess = await validateAgentAccess(input.agentId, ctx.userId, "admin")
      if (!hasAccess) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins and owners can modify settings",
        })
      }

      await db
        .update(agentsTable)
        .set({
          name: input.name,
        })
        .where(eq(agentsTable.id, input.agentId))

      return { success: true }
    }),
})
