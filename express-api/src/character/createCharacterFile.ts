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

const createPromises = (paths: string[], contentStrings: string[]) => {
  const prompts = createPromptsForCharacterFile(contentStrings, {
    accountBio:
      "VP of AI @Vercel • Creator of @v0 @aisdk • Founder @Turborepo (acquired by @Vercel ) • Angel Investor ",
    accountName: "Jared Palmer",
  })

  let returnedPromises: Promise<{
    response: Together.Chat.Completions.ChatCompletion
    path: string
  }>[] = []
  paths.forEach((path) => {
    switch (path) {
      case "bio":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.bioPrompt.system,
            content: prompts.bioPrompt.content,
            path: "bio",
          })
        )
        break
      case "lore":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.lorePrompt.system,
            content: prompts.lorePrompt.content,
            path: "lore",
          })
        )
        break
      case "adjectives":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.adjectivesPrompt.system,
            content: prompts.adjectivesPrompt.content,
            path: "adjectives",
          })
        )
        break
      case "knowledge":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.knowledgePrompt.system,
            content: prompts.knowledgePrompt.content,
            path: "knowledge",
          })
        )
        break
      case "topics":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.topicsPrompt.system,
            content: prompts.topicsPrompt.content,
            path: "topics",
          })
        )
        break
      case "style.post":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.stylePostPrompt.system,
            content: prompts.stylePostPrompt.content,
            path: "style.post",
          })
        )
        break
      case "style.chat":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.styleChatPrompt.system,
            content: prompts.styleChatPrompt.content,
            path: "style.chat",
          })
        )
        break
      case "style.all":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.styleAllPrompt.system,
            content: prompts.styleAllPrompt.content,
            path: "style.all",
          })
        )
        break
      case "messageExamples":
        returnedPromises.push(
          generateCharacterFileProperty({
            system: prompts.messageExamplesPrompt.system,
            content: prompts.messageExamplesPrompt.content,
            path: "messageExamples",
          })
        )
    }
  })
  return returnedPromises
}

const assignPathsToCharacterFile = (
  characterFile: TargetCharacterAttributes,
  response: { response: Together.Chat.Completions.ChatCompletion; path: string }
) => {
  let newCharacterFile = { ...characterFile }
  let retryPaths: string[] = []
  try {
    const path = response.path
    const parsed = JSON.parse(
      response.response.choices[0].message?.content || "[]"
    )
    if (path.startsWith("style.")) {
      const [_, subPath] = path.split(".")
      characterFile.style[subPath as keyof typeof characterFile.style] = parsed
    } else {
      characterFile[path as keyof typeof characterFile] = parsed as never
    }
  } catch (error) {
    console.error(`Error parsing ${response.path}`, error)
    console.log(
      "The bad json was: ",
      response.response.choices[0].message?.content
    )

    retryPaths.push(response.path)
  }
  return { newCharacterFile, retryPaths }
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
    bio: [],
    lore: [],
    postExamples: top20ContentStrings,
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

  // initial path
  const initialPaths = [
    "bio",
    "lore",
    "adjectives",
    "knowledge",
    "topics",
    "style.post",
    "style.all",
    "style.chat",
    "messageExamples",
  ]
  let retryPaths: string[] = []
  const initialPromises = createPromises(initialPaths, contentStrings)
  console.log("sending out initial promises")
  const initialResponses = await Promise.all(initialPromises)

  console.log("finished initial promises")

  initialResponses.forEach((response, _) => {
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
      console.error(`Error parsing ${response.path}`, error)
      console.log(
        "The bad json was: ",
        response.response.choices[0].message?.content
      )

      retryPaths.push(response.path)
    }
  })

  console.log("finished initial paths")

  let retryCounter = 0
  while (retryCounter < 3 || retryPaths.length > 0) {
    console.log("Retrying paths: ", retryPaths)
    console.log("Retry counter: ", retryCounter)
    const retryPromises = createPromises(retryPaths, contentStrings)
    const retryResponses = await Promise.all(retryPromises)

    retryResponses.forEach((response, _) => {
      const { newCharacterFile, retryPaths: newRetryPaths } =
        assignPathsToCharacterFile(characterFile, response)
      characterFile = newCharacterFile
      retryPaths = newRetryPaths
    })
    retryCounter++
  }

  console.log(`Created character file in ${Date.now() - startTime}ms`)

  return {
    data: characterFile,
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
