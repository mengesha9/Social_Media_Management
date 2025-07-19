import { GenerationStepData, MessageExample } from "@squib/db"
import { FilteredTweet } from "../../data_processing/filterTweetsWithLLM"
import { UserInfoWithOnboarding } from "../../../../types"
import { LinkedInProfile } from "../../scraping/scrapeLinkedIn"
import generateTopics from "./properties/generateTopics"
import generateBio from "./properties/generateBio"
import generateLore from "./properties/generateLore"
import generateKnowledge from "./properties/generateKnowledge"
import generatePostExamples from "./properties/generatePostExamples"
import generateMessageExamples from "./properties/generateMessageExamples"
import generateStyle from "./properties/generateStyle"
import generateAdjectives from "./properties/generateAdjectives"
import generateSystem from "./properties/generateSystem"
import CHARACTER_GEN_CONFIG from "../../character-gen-config"
import updateDbProgress from "../../utils/updateDbProgress"
import { ParsedFiles } from "../../data_processing/parseFiles"

export type CharacterFileData = {
  user: UserInfoWithOnboarding
  tweets?: FilteredTweet[]
  linkedinData?: LinkedInProfile
  websiteData?: any[]
  progressObject: GenerationStepData
  onboardingId: string
  agentId: string
  files: ParsedFiles
}

export type CharacterFile = {
  system: string // the system prompt for the character
  bio: string[] // the users background
  lore: string[] // the users backstory and lore
  knowledge: string[] // things that the user knows about
  messageExamples: MessageExample[][] // examples of a conversation the user has had
  postExamples: string[] // examples of posts the user has made
  topics: string[] // topics the user is interested in or likes to talk about
  style: {
    all: string[] // the users overall style of writing
    chat: string[] // the users style of writing when in a conversation
    post: string[] // the users style of writing when posting
  }
  adjectives: string[] // adjectives that describe the user and their writing
}

export class GenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GenerationError";
  }
}

export class InsufficientDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsufficientDataError";
  }
}

export default async function createInitialCharacterFile(
  data: CharacterFileData,
  progressObject: GenerationStepData
) {
  console.log(
    `[Create Initial Character File] Starting character file generation for ${data.user.onboarding.name}`
  )

  // Generate one by one with 2 second delays to avoid rate limiting

  progressObject.generation.data[0].progress = 0.34
  await updateDbProgress(progressObject, data.onboardingId)

  try {
    const topics = await generateTopics(data)
    console.log(
      `[Create Initial Character File] Generated ${topics.length} topics`
    )
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        CHARACTER_GEN_CONFIG.initialCharacterFile.delayBetweenGenerations
      )
    )
    const bio = await generateBio(data)
    console.log(
      `[Create Initial Character File] Generated ${bio.length} bio statements`
    )
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        CHARACTER_GEN_CONFIG.initialCharacterFile.delayBetweenGenerations
      )
    )
    const lore = await generateLore(data)
    console.log(
      `[Create Initial Character File] Generated ${lore.length} lore statements`
    )
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        CHARACTER_GEN_CONFIG.initialCharacterFile.delayBetweenGenerations
      )
    )
    const knowledge = await generateKnowledge(data)
    console.log(
      `[Create Initial Character File] Generated ${knowledge.length} knowledge areas`
    )
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        CHARACTER_GEN_CONFIG.initialCharacterFile.delayBetweenGenerations
      )
    )
    const postExamples = await generatePostExamples(data)
    console.log(
      `[Create Initial Character File] Generated ${postExamples.length} post examples`
    )
    progressObject.generation.data[0].progress = 1
    progressObject.generation.data[1].progress = 0.47
    await updateDbProgress(progressObject, data.onboardingId)
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        CHARACTER_GEN_CONFIG.initialCharacterFile.delayBetweenGenerations
      )
    )
    const messageExamples = await generateMessageExamples(data)
    console.log(
      `[Create Initial Character File] Generated ${messageExamples.length} message examples`
    )

    await new Promise((resolve) =>
      setTimeout(
        resolve,
        CHARACTER_GEN_CONFIG.initialCharacterFile.delayBetweenGenerations
      )
    )
    const style = await generateStyle(data)
    console.log(`[Create Initial Character File] Generated style`)
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        CHARACTER_GEN_CONFIG.initialCharacterFile.delayBetweenGenerations
      )
    )
    const adjectives = await generateAdjectives(data)
    console.log(
      `[Create Initial Character File] Generated ${adjectives.length} adjectives`
    )
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        CHARACTER_GEN_CONFIG.initialCharacterFile.delayBetweenGenerations
      )
    )
    const system = await generateSystem(data)
    progressObject.generation.data[1].progress = 1
    await updateDbProgress(progressObject, data.onboardingId)

    console.log(`[Create Initial Character File] Generated system`)
    console.log(`- System: ${system ? "Generated" : "Failed"}`)
    console.log(`- Bio: ${bio.length} statements`)
    console.log(`- Lore: ${lore.length} statements`)
    console.log(`- Knowledge: ${knowledge.length} areas`)
    console.log(`- Topics: ${topics.length} topics`)
    console.log(`- Post Examples: ${postExamples.length} posts`)
    console.log(`- Message Examples: ${messageExamples.length} conversations`)
    console.log(
      `- Style: all(${style.all.length}), chat(${style.chat.length}), post(${style.post.length})`
    )
    console.log(`- Adjectives: ${adjectives.length} adjectives`)

    const characterFile: CharacterFile = {
      system,
      bio,
      lore,
      knowledge,
      messageExamples,
      postExamples,
      topics,
      style,
      adjectives,
    }

    return { characterFile }

  } catch (error) {
    if (error instanceof GenerationError) {
      console.log(`[Create Initial Character File] Failed to generate ${error.message}`)
      // Check only for topics failure
      if (error.message.includes("topics")) {
        throw new InsufficientDataError("Insufficient data to generate topics. User needs to provide more information.")
      }
    }
  }
}
