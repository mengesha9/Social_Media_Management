"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function removeDMTarget(targetId: string) {
  const trpc = await createServerTRPCClient()
  return await trpc.dm.removeTarget.mutate({ targetId })
}
