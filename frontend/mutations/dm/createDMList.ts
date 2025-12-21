"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function createDMList(
  agentId: string,
  name: string,
  messagingFocus?: string,
  autoDiscoverTargets?: boolean,
) {
  const trpc = await createServerTRPCClient()
  return await trpc.dm.createList.mutate({
    agentId,
    name,
    messagingFocus: messagingFocus || undefined,
    autoDiscoverTargets: autoDiscoverTargets || false,
  })
}
