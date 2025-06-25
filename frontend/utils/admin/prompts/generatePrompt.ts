import { ScrapingResult } from "@/context/admin/generate-provider"

type GeneratePrompts = {
  customize: (scrapingResults: ScrapingResult, userPrompt: string) => string
}
export const generatePrompt: GeneratePrompts = {
  customize: (scrapingResults: ScrapingResult, userPrompt: string) => {
    return `You are an agent data processor. Your task is to customize web scraping results based on specific user instructions.
            
        Scraping Results: ${JSON.stringify(scrapingResults, null, 2)}
    
        Customization Instructions:
        ${userPrompt}
    
        Generate updated scraping results in the following JSON format:
        {
            "name": string
            "bio": string[]
            "people": string[]
            "adjectives": string[]
            "system": string
            "postExamples": string[]
            "messageExamples": { "user": string; "content": string }[]
            "knowledge": string[]
            "lore": string[]
            "topics": string[]
            "style": { "all": string[]; "chat": string[]; "post": string[] }
        }
    
        Your job is to modify the "scrapingResults" field above according to the customization instructions. Keep the same structure but apply the requested changes.
    
        NOTE: ONLY return the JSON object, no additional text or explanation.`
  },
}
