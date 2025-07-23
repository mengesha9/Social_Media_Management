import { JSDOM } from "jsdom"
import logger from "@squib/logger"

export default async function extractPersonalityData(
  personalityTypeUrl: string
) {
  try {
    const response = await fetch(personalityTypeUrl, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const html = await response.text()
    const dom = new JSDOM(html)
    const document = dom.window.document

    // Find the component with the data attribute
    const profileComponent = document.querySelector(
      "standalone-profile-page-guest"
    )

    if (!profileComponent) {
      throw new Error("Profile component not found")
    }

    // Extract the JSON data from the :data attribute
    const dataAttr = profileComponent.getAttribute(":data")

    if (!dataAttr) {
      throw new Error("Data attribute not found")
    }

    // Parse the HTML-encoded JSON
    const decodedData = dataAttr
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")

    const personalityData = JSON.parse(decodedData)

    // Extract key information
    const extracted = {
      personalityType: personalityData.personalityNice,
      mbti: personalityData.personalityCode,
      scores: {
        energy: `${personalityData.traitPcts[0]}% ${personalityData.traits.energy}`,
        mind: `${personalityData.traitPcts[1]}% ${personalityData.traits.mind}`,
        nature: `${personalityData.traitPcts[2]}% ${personalityData.traits.nature}`,
        tactics: `${personalityData.traitPcts[3]}% ${personalityData.traits.tactics}`,
        identity: `${personalityData.traitPcts[4]}% ${personalityData.traits.identity}`,
      },
      personality:
        personalityData.details?.cards?.personality.snippetHtml || "",
      role: personalityData.details?.cards?.role.snippetHtml || "",
    }

    return extracted
  } catch (error) {
    logger.error(
      "Error extracting personality data:",
      error instanceof Error ? error.message : "Unknown error"
    )
    return null
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  extractPersonalityData(
    "https://www.16personalities.com/profiles/isfp-t/m/dheezpy7q"
  ).then((result) => {
    if (result) {
      logger.info("Extraction completed successfully")
    } else {
      logger.info("Extraction failed")
    }
  })
}
