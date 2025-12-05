"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"

export async function triggerImageDescription(uploadedImageIds: string[]) {
  try {
    const trpc = await createServerTRPCClient()

    await trpc.delta.generateImageSummary.mutate({
      uploadedImages: uploadedImageIds,
    })

    return { data: true, error: null }
  } catch (error) {
    return { data: null, error: "Failed to trigger image description" }
  }
}
