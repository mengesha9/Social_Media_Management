"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"
import logger from "@squib/logger"

export const rewriteText = async (
  selectedText: string,
  fullText: string,
  context?: string,
  customPrompt?: string,
) => {
  try {
    if (!selectedText || typeof selectedText !== "string") {
      return { data: null, error: "Invalid selected text" }
    }

    if (selectedText.length < 3) {
      return { data: null, error: "Selected text too short" }
    }

    if (selectedText.length > 1000) {
      return { data: null, error: "Selected text too long" }
    }

    logger.info("rewriteText mutation - REQUEST", {
      selectedTextLength: selectedText.length,
      fullTextLength: fullText.length,
      hasContext: !!context,
      hasCustomPrompt: !!customPrompt,
    })

    const trpc = await createServerTRPCClient()

    const result = await trpc.actions.rewriteText.mutate({
      selectedText,
      fullText,
      context: context || "",
      customPrompt: customPrompt || "",
    })

    return { data: result.rewrittenText, error: null }
  } catch (error) {
    logger.error("Error rewriting text", {
      error: error instanceof Error ? error.message : String(error),
    })
    return { data: null, error: error instanceof Error ? error.message : "Failed to rewrite text" }
  }
}
