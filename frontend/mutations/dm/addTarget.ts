"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function addDMTarget(
  listId: string,
  handle: string,
  name?: string,
  profileUrl?: string,
) {
  const trpc = await createServerTRPCClient()
  return await trpc.dm.addTarget.mutate({
    listId,
    handle,
    name,
    profileUrl,
  })
}
