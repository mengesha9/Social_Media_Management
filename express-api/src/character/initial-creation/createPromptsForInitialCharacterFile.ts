import { z } from "zod"
import { createAdjectivesPrompt } from "./prompts/adjectives-prompt"
import { createBioPrompt } from "./prompts/bio-prompt"
import { createKnowledgePrompt } from "./prompts/knowledge-prompt"
import { createLorePrompt } from "./prompts/lore-prompt"
import { createMessageExamplesPrompt } from "./prompts/message-example-prompt"
import { createAllStylePrompt } from "./prompts/style-all-prompt"
import { createChatStylePrompt } from "./prompts/style-chat-prompt"
import { createPostStylePrompt } from "./prompts/style-post-prompt"
import { createTopicsPrompt } from "./prompts/topics-prompt"
import {
  createCharacterSystemPrompt,
  systemPromptSchema,
} from "./prompts/system-character-prompt"
import zodToJsonSchema from "zod-to-json-schema"
import { createStylePrompt } from "./prompts/style-prompt"
import { Tweet } from "rettiwt-api"

const baseSchema = z.array(z.string())
const baseJson = zodToJsonSchema(baseSchema, {
  target: "openAi",
})

const styleSchema = z.object({
  all: z.array(z.string()),
  chat: z.array(z.string()),
  post: z.array(z.string()),
})

const styleJson = zodToJsonSchema(styleSchema, {
  target: "openAi",
})

const adjectivesSchema = z.array(
  z.object({
    item: z.string(),
    reference: z.array(z.string()),
  })
)

const adjectivesJson = zodToJsonSchema(adjectivesSchema, {
  target: "openAi",
})

const messageExamplesSchema = z.array(
  z.array(
    z.object({
      user: z.string(),
      content: z.object({
        text: z.string(),
      }),
    })
  )
)

const messageExamplesJson = zodToJsonSchema(messageExamplesSchema, {
  target: "openAi",
})

const adjectivesSystemPrompt = `Only respond with valid JSON. Do not include any explanation or commentary. Do not include any special characters surrounding the JSON strings. Do not add headers or titles indicating where content is. For each adjective example given, you must include at least 5 real tweets that demonstrate that adjective. You may use the same example tweet in multiple adjectives if the tweet demonstrates all adjectives.`

const systemPrompt = `Only respond with valid JSON. Do not include any explanation or commentary. Do not add headers or titles indicating where content is. Do not include any special characters surrounding the JSON strings.`

export const createPromptsForInitialCharacterFile = (
  data: {
    tweets: Tweet[]
    cursors: string[]
    contentStrings: string[]
    topContentStrings: string[]
    username: string
    authorId: string
    twitterName: string
    bio: string
  }[]
) => {
  return {
    messageExamplesPrompt: {
      schema: messageExamplesJson,
      system: systemPrompt,
      content: createMessageExamplesPrompt(data),
    },
    bioPrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createBioPrompt(data),
    },
    lorePrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createLorePrompt(data),
    },
    adjectivesPrompt: {
      schema: adjectivesJson,
      system: adjectivesSystemPrompt,
      content: createAdjectivesPrompt(data),
    },
    knowledgePrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createKnowledgePrompt(data),
    },
    topicsPrompt: {
      schema: baseJson,
      system: systemPrompt,
      content: createTopicsPrompt(data),
    },
    stylePrompt: {
      schema: styleJson,
      system: systemPrompt,
      content: createStylePrompt(data),
    },
    // testing making these all 1 prompt to avoid repetition
    // stylePostPrompt: {
    //   schema: baseJson,
    //   system: systemPrompt,
    //   content: createPostStylePrompt(contentStrings, {
    //     accountBio,
    //     accountName,
    //   }),
    // },
    // styleChatPrompt: {
    //   schema: baseJson,
    //   system: systemPrompt,
    //   content: createChatStylePrompt(contentStrings, {
    //     accountBio,
    //     accountName,
    //   }),
    // },
    // styleAllPrompt: {
    //   schema: baseJson,
    //   system: systemPrompt,
    //   content: createAllStylePrompt(contentStrings, {
    //     accountBio,
    //     accountName,
    //   }),
    // },
    systemCharacterPrompt: {
      schema: systemPromptSchema,
      system: systemPrompt,
      content: createCharacterSystemPrompt(data),
    },
  }
}
