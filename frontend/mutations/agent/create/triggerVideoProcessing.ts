"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export async function triggerVideoProcessing(uploadedVideoIds: string[]) {
  try {
    const trpc = await createServerTRPCClient()

    await trpc.delta.generateVideoSummary.mutate({
      uploadedVideos: uploadedVideoIds,
    })

    return { data: true, error: null }
  } catch (error) {
    return { data: null, error: "Failed to trigger video processing" }
  }
}
