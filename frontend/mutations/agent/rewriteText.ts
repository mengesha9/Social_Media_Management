"use server"

import { REWRITE_TEXT_URL } from "@/constants/api"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"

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

    // 🎯 Enhanced logging: Show what's being sent to AI
    console.log("🔄 rewriteText mutation - REQUEST:", {
      selectedText: `"${selectedText}"`,
      fullTextPreview: `"${fullText}"`,
      fullTextLength: fullText.length,
      context: context || "No context provided",
      customPrompt: customPrompt || "No custom prompt"
    })

    const response = await fetchWithAuthServer(REWRITE_TEXT_URL, {
      method: "POST",
      body: JSON.stringify({ selectedText, fullText, context, customPrompt }),
    })

    console.log("rewriteText mutation - response status:", response.status, response.ok)

    if (!response.ok) {
      const errorText = await response.text()
      console.error("rewriteText mutation - error response:", errorText)
      return { data: null, error: errorText }
    }

    const data = await response.json()
    
    if (!data.rewrittenText) {
      console.error("rewriteText mutation - missing rewrittenText in response:", data)
      return { data: null, error: "No rewritten text in response" }
    }

    // 🎯 Enhanced logging: Show AI response and comparison
    console.log("✅ rewriteText mutation - RESPONSE:", {
      success: data.success,
      originalLength: fullText.length,
      rewrittenLength: data.rewrittenText.length,
      rewrittenText: `"${data.rewrittenText}"`,
      lengthChange: data.rewrittenText.length - fullText.length
    })
    
    return { data: data.rewrittenText, error: null }
  } catch (error) {
    console.error("Error rewriting text:", error)
    return { data: null, error: error }
  }
}

