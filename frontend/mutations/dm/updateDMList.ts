"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function updateDMList(
  listId: string,
  data: {
    name?: string
    messagingFocus?: string
    autoDiscoverTargets?: boolean
  },
) {
  const trpc = await createServerTRPCClient()
  return await trpc.dm.updateList.mutate({
    listId,
    ...data,
  })
}
