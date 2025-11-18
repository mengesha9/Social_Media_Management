"use server"

import { REWRITE_TEXT_URL } from "@/constants/api"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import logger from "@squib/logger"

export const rewriteText = async (selectedText: string, fullText: string, context?: string, customPrompt?: string) => {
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
      hasCustomPrompt: !!customPrompt
    })

    const response = await fetchWithAuthServer(REWRITE_TEXT_URL, {
      method: "POST",
      body: JSON.stringify({ selectedText, fullText, context, customPrompt }),
    })

    logger.info("rewriteText mutation - response received", { status: response.status, ok: response.ok })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error("rewriteText mutation - error response", { errorText, status: response.status })
      return { data: null, error: errorText || "Failed to rewrite text" }
    }

    const data = await response.json()
    
    if (!data.rewrittenText) {
      logger.error("rewriteText mutation - missing rewrittenText in response", { data })
      return { data: null, error: "No rewritten text in response" }
    }

    logger.info("rewriteText mutation - RESPONSE", {
      success: data.success,
      originalLength: fullText.length,
      rewrittenLength: data.rewrittenText.length,
      lengthChange: data.rewrittenText.length - fullText.length
    })
    
    return { data: data.rewrittenText, error: null }
  } catch (error) {
    logger.error("Error rewriting text", { error: error instanceof Error ? error.message : String(error) })
    return { data: null, error: error instanceof Error ? error.message : "Failed to rewrite text" }
  }
}

