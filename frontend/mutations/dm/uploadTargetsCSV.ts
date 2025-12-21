"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export default async function uploadTargetsCSV(listId: string, csvData: string) {
  const trpc = await createServerTRPCClient()
  return await trpc.dm.uploadTargetsCSV.mutate({
    listId,
    csvData,
  })
}
