"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function discoverTargets(listId: string) {
  const trpc = await createServerTRPCClient()
  return await trpc.dm.discoverTargets.mutate({ listId })
}
