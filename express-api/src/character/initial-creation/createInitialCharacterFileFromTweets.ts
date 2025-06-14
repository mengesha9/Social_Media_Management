import Together from "together-ai"
import { createPromptsForInitialCharacterFile } from "./createPromptsForInitialCharacterFile"
import { Tweet } from "rettiwt-api"

export type TargetCharacterAttributes = {
  system: string
  bio: string[]
  lore: string[]
  postExamples: string[]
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

if (!togetherKey) {
  console.error("TOGETHER_API_KEY is not set")
  process.exit(1)
}

const together = new Together({
  apiKey: togetherKey,
})

const config = {
  model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
  temperature: 0.55,
  top_p: 0.85,
  frequency_penalty: 0.45,
}

const generateCharacterFileProperty = async ({
  system,
  content,
  schema,
  path,
}: {
  system: string
  content: string
  schema: Record<string, unknown>
  path: string
}) => {
  const response = await together.chat.completions.create({
    ...config,
    max_tokens:
      path === "adjectives" ? 10000 : path === "messageExamples" ? 5000 : 3000,
    frequency_penalty: path === "adjectives" ? 0 : 0.4,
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
    response_format: {
      type: "json_schema",
      schema: schema,
    },
  })
  return { response, path }
}

const createPromises = (
  paths: string[],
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
  const prompts = createPromptsForInitialCharacterFile(data)

  let returnedPromises: Promise<{
    response: Together.Chat.Completions.ChatCompletion
    path: string
  }>[] = []
  paths.forEach((path) => {
    switch (path) {
      case "system":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.systemCharacterPrompt.system,
            content: prompts.systemCharacterPrompt.content,
            schema: prompts.systemCharacterPrompt.schema,
            path: "system",
          })
        )
        break
      case "bio":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.bioPrompt.system,
            content: prompts.bioPrompt.content,
            schema: prompts.bioPrompt.schema,
            path: "bio",
          })
        )
        break
      case "lore":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.lorePrompt.system,
            content: prompts.lorePrompt.content,
            schema: prompts.lorePrompt.schema,
            path: "lore",
          })
        )
        break
      case "adjectives":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.adjectivesPrompt.system,
            content: prompts.adjectivesPrompt.content,
            schema: prompts.adjectivesPrompt.schema,
            path: "adjectives",
          })
        )
        break
      case "knowledge":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.knowledgePrompt.system,
            content: prompts.knowledgePrompt.content,
            schema: prompts.knowledgePrompt.schema,
            path: "knowledge",
          })
        )
        break
      case "topics":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.topicsPrompt.system,
            content: prompts.topicsPrompt.content,
            schema: prompts.topicsPrompt.schema,
            path: "topics",
          })
        )
        break
      case "style":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.stylePrompt.system,
            content: prompts.stylePrompt.content,
            schema: prompts.stylePrompt.schema,
            path: "style",
          })
        )
        break
      // case "style.post":
      //   returnedPromises.push(
      //     generateCharacterFileProperty({
      //       system: prompts.stylePostPrompt.system,
      //       content: prompts.stylePostPrompt.content,
      //       schema: prompts.stylePostPrompt.schema,
      //       path: "style.post",
      //     })
      //   );
      //   break;
      // case "style.chat":
      //   returnedPromises.push(
      //     generateCharacterFileProperty({
      //       system: prompts.styleChatPrompt.system,
      //       content: prompts.styleChatPrompt.content,
      //       schema: prompts.styleChatPrompt.schema,
      //       path: "style.chat",
      //     })
      //   );
      //   break;
      // case "style.all":
      //   returnedPromises.push(
      //     generateCharacterFileProperty({
      //       system: prompts.styleAllPrompt.system,
      //       content: prompts.styleAllPrompt.content,
      //       schema: prompts.styleAllPrompt.schema,
      //       path: "style.all",
      //     })
      //   );
      //   break;
      case "messageExamples":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.messageExamplesPrompt.system,
            content: prompts.messageExamplesPrompt.content,
            schema: prompts.messageExamplesPrompt.schema,
            path: "messageExamples",
          })
        )
    }
  })
  return returnedPromises
}

const assignPathsToCharacterFile = (
  characterFile: TargetCharacterAttributes,
  response: { response: string[] | string; path: string }
) => {
  let newCharacterFile = { ...characterFile }
  try {
    const path = response.path
    // if (path.startsWith("style.")) {
    //   const [_, subPath] = path.split(".")
    //   newCharacterFile.style[subPath as keyof typeof newCharacterFile.style] =
    //     response.response as string[]
    // } else {
    newCharacterFile[path as keyof typeof newCharacterFile] =
      response.response as never
    // }
  } catch (error) {
    console.error(`Error parsing ${response.path}.`)
  }
  return { newCharacterFile }
}

type CreateInitialCharacterFileFromTweets = {
  twitterScrapeResults: {
    tweets: Tweet[]
    cursors: string[]
    contentStrings: string[]
    topContentStrings: string[]
    username: string
    authorId: string
    twitterName: string
    bio: string
  }[]
  linkedInScrapeResults?: any // todo: add type
}

export default async function createInitialCharacterFileFromTweets(
  data: CreateInitialCharacterFileFromTweets
) {
  const startTime = Date.now()

  // ! Optimization are being put off, right now, were just getting SIGMA ENGINE !!! v2 in

  let characterFile = {
    system: "",
    bio: [],
    lore: [],
    postExamples: data.twitterScrapeResults[0].topContentStrings
      .sort(() => Math.random() - 0.5)
      .slice(0, 25), // 25 randomly selected posts from top performing posts
    adjectives: [],
    knowledge: [],
    topics: [],
    messageExamples: [[]],
    style: {
      all: [],
      chat: [],
      post: [],
    },
  } as TargetCharacterAttributes

  // ? So right now we are just going to pass the content strings
  // ? once we have some kind of good scoring system, we can see
  // ? how we can optimize the initial promps to include like counts,
  // ? subsections of data, etc.

  // initial path
  const initialPaths = [
    "system",
    "bio",
    "lore",
    "adjectives",
    "knowledge",
    "topics",
    "style",
    // "style.post",
    // "style.all",
    // "style.chat",
    "messageExamples",
  ]
  const initialPromises = createPromises(
    initialPaths,
    data.twitterScrapeResults
  )
  const initialResponses = await Promise.all(initialPromises)

  type AdjectivesMap = Record<string, string[]>

  let adjectivesMap: AdjectivesMap = {}
  const responsesForCharacterFile = initialResponses.map((response) => {
    if (
      !response.response.choices[0].message ||
      !response.response.choices[0].message.content
    ) {
      throw new Error("No message in response")
    }

    const parsed = JSON.parse(response.response.choices[0].message.content)

    if (response.path === "adjectives") {
      let adjectiveList: string[] = []
      parsed.forEach((item: { item: string; reference: string[] }) => {
        adjectivesMap[item.item] = item.reference
        adjectiveList.push(item.item)
      })
      return {
        path: response.path,
        response: adjectiveList as string[],
      }
    } else if (response.path === "system") {
      // System prompt returns an object with systemPrompt property
      return {
        path: response.path,
        response: parsed.systemPrompt as string,
      }
    } else {
      return {
        path: response.path,
        response: parsed as string[],
      }
    }
  })

  responsesForCharacterFile.forEach((response, _) => {
    const { newCharacterFile } = assignPathsToCharacterFile(
      characterFile,
      response
    )
    characterFile = { ...newCharacterFile }
  })

  console.log(`Created character file in ${Date.now() - startTime}ms`)

  return {
    initialCharacterFileData: {
      characterFile,
      adjectivesMap,
    },
    error: null,
  }
}
