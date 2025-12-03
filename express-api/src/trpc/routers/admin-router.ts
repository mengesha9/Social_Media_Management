import {
  getAdminAgentStatusSchema,
  startAdminAgentSchema,
  stopAdminAgentSchema,
} from "@squib/schemas"
import { router, adminProcedure } from "@squib/trpc"
import { getAgentStatus, startAgentAdmin, stopAgentAdmin } from "../../admin/admin-utils"

export const adminRouter = router({
  getAgentStatus: adminProcedure.input(getAdminAgentStatusSchema).query(async ({ ctx, input }) => {
    return await getAgentStatus(input, ctx)
  }),

  startAgent: adminProcedure.input(startAdminAgentSchema).mutation(async ({ ctx, input }) => {
    return await startAgentAdmin(input, ctx)
  }),

  stopAgent: adminProcedure.input(stopAdminAgentSchema).mutation(async ({ ctx, input }) => {
    return await stopAgentAdmin(input, ctx)
  }),
})
