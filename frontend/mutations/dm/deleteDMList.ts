"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function deleteDMList(listId: string) {
  const trpc = await createServerTRPCClient()
  return await trpc.dm.deleteList.mutate({ listId })
}
