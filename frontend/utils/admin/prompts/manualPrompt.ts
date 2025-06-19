interface ScrapingResult {
  [key: string]: unknown
}

type ManualPrompts = {
  customize: (scrapingResults: ScrapingResult, userPrompt: string) => string
}

export const manualPrompt: ManualPrompts = {
  customize: (scrapingResults: ScrapingResult, userPrompt: string) => {
    return `You are an agent data processor. Your task is to customize web scraping results based on specific user instructions.
        
    Original Data:
    Scraping Results: ${JSON.stringify(scrapingResults, null, 2)}

    Customization Instructions:
    ${userPrompt}

    Generate updated scraping results in the following JSON format:
    {
        "bio": string[]
        "people": string[]
        "knowledge": string[]
        "lore": string[]
        "messageExamples": { "user": string; "content": string }[]
        "postExamples": string[]
        "topics": string[]
        "adjectives": string[]
        "style": { "all": string[]; "chat": string[]; "post": string[] }
        "system": string
        "name": string
    }

    Your job is to modify the "updatedScrapingResults" field above according to the customization instructions. Keep the same structure but apply the requested changes.

    NOTE: ONLY return the JSON object, no additional text or explanation.`
  },
}
