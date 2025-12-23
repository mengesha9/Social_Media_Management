import { protectedProcedure, router } from "@squib/trpc"
import { getProxyLocations } from "../../proxy/proxy-utils"

export const proxyRouter = router({
  getLocations: protectedProcedure.query(async ({ ctx }) => {
    return await getProxyLocations(undefined, ctx)
  }),
})
