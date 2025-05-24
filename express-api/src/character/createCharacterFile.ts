import Together from "together-ai"
import { ExampleJson } from "../routes/example_json"
import { createPromptsForCharacterFile } from "./createPromptsForCharacterFile"

type TargetCharacterAttributes = {
  system: string
  bio: string[]
  lore: string[]
  postExamples: string[] // this will be real tweets
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  messageExamples: {
    name: string
    content: {
      text: string
    }
  }[][]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
}

const togetherKey = process.env.TOGETHER_API_KEY!

const together = new Together({
  apiKey: process.env.TOGETHER_API_KEY,
})

const config = {
  model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
  max_tokens: 5000,
  temperature: 0.7,
  top_p: 0.9,
  frequency_penalty: 0.5,
}

export default async function createCharacterFile(data: ExampleJson) {
  const startTime = Date.now()
  if (!togetherKey) {
    console.error("TOGETHER_API_KEY is not set")
    return { data: null, error: "TOGETHER_API_KEY is not set" }
  }

  // ! Optimization are being put off, right now, were just getting SIGMA ENGINE !!! v2 in

  // first remove retweets
  const noRetweets = data.filter((tweet) => !tweet.retweetedTweet)

  // we will handle these later as messageExamples, but now lets remove replies
  const noReplies = noRetweets.filter((tweet) => !tweet.quoted)

  // for now were going to just boil all data down to the content string.
  const contentStrings = noReplies.map((tweet) => tweet.fullText)
  const top20ContentStrings = noReplies
    .sort((a, b) => b.likeCount - a.likeCount)
    .slice(0, 20)
    .map((tweet) => tweet.fullText)

  let characterFile = {
    system: "",
    bio: null,
    lore: null,
    postExamples: top20ContentStrings,
    adjectives: null,
    knowledge: null,
    topics: null,
    messageExamples: null,
    style: {
      all: null,
      chat: null,
      post: null,
    },
  }

  const prompts = createPromptsForCharacterFile(contentStrings, {
    accountBio:
      "VP of AI @Vercel • Creator of @v0 @aisdk • Founder @Turborepo (acquired by @Vercel ) • Angel Investor ",
    accountName: "Jared Palmer",
  })

  let errors: { field: string; error: any }[] = []

  // loop to create basic string[] properties

  const promises = [
    generateCharacterFileProperty({
      system: prompts.bioPrompt.system,
      content: prompts.bioPrompt.content,
      path: "bio",
    }),
    generateCharacterFileProperty({
      system: prompts.lorePrompt.system,
      content: prompts.lorePrompt.content,
      path: "lore",
    }),
    generateCharacterFileProperty({
      system: prompts.adjectivesPrompt.system,
      content: prompts.adjectivesPrompt.content,
      path: "adjectives",
    }),
    generateCharacterFileProperty({
      system: prompts.knowledgePrompt.system,
      content: prompts.knowledgePrompt.content,
      path: "knowledge",
    }),
    generateCharacterFileProperty({
      system: prompts.topicsPrompt.system,
      content: prompts.topicsPrompt.content,
      path: "topics",
    }),
    generateCharacterFileProperty({
      system: prompts.stylePostPrompt.system,
      content: prompts.stylePostPrompt.content,
      path: "style.post",
    }),
    generateCharacterFileProperty({
      system: prompts.styleChatPrompt.system,
      content: prompts.styleChatPrompt.content,
      path: "style.chat",
    }),
    generateCharacterFileProperty({
      system: prompts.styleAllPrompt.system,
      content: prompts.styleAllPrompt.content,
      path: "style.all",
    }),
    generateCharacterFileProperty({
      system: prompts.messageExamplesPrompt.system,
      content: prompts.messageExamplesPrompt.content,
      path: "messageExamples",
    }),
  ]

  const responses = await Promise.all(promises)

  responses.forEach((response, _) => {
    try {
      const path = response.path
      const parsed = JSON.parse(
        response.response.choices[0].message?.content || "[]"
      )
      if (path.startsWith("style.")) {
        const [_, subPath] = path.split(".")
        characterFile.style[subPath as keyof typeof characterFile.style] =
          parsed
      } else {
        characterFile[path as keyof typeof characterFile] = parsed as never
      }
    } catch (error) {
      console.error("Error parsing response", error)
      errors.push({
        field: response.path,
        error: error,
      })
    }
  })

  console.log(`Created character file in ${Date.now() - startTime}ms`)

  return {
    data: {
      characterFile,
      errors,
    },
    error: null,
  }
}

const generateCharacterFileProperty = async ({
  system,
  content,
  path,
}: {
  system: string
  content: string
  path: string
}) => {
  const response = await together.chat.completions.create({
    ...config,
    messages: [
      {
        role: "system",
        content: system,
      },
      {
        role: "user",
        content: content,
      },
    ],
  })
  return { response, path }
}
