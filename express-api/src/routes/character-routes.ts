import { Router } from "express"
import { getTwitterClient } from "../utils/twitter-client"
import { CursoredData, Rettiwt, Tweet } from "rettiwt-api"
import { scrapeData } from "../character/scrapeData"
import { exampleJson } from "./example_json"
import createCharacterFile from "../character/createCharacterFile"
import { charactersTable, db } from "@squib/db"

const router = Router()

router.post("/create", async (req, res) => {
  const { username, name, websites } = req.body

  if (!username || !name) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  // my id is 1696298593425010688
  // matts username is themattgacek
  // his id is 1455973527308341256
  // jared palmer is 44936471

  // uncomment to get live data
  // const { data, error } = await scrapeData({ id: "44936471" })
  // if (!data || error) {
  //   return res.status(500).json({ error: `Error scraping data: ${error}` })
  // }

  creationRoutine(username, name, websites)

  // this has 541 tweets inside, we will use it to test training the char files

  return res.status(200).json({ message: "Character file created" })
})

const creationRoutine = async (
  username: string,
  name: string,
  websites: string
) => {
  const exData = exampleJson

  const { data, error } = await createCharacterFile(exData)
  await db.insert(charactersTable).values({
    username,
    name,
    websites,
    error: error,
    finishedAt: new Date(),
    adjectives: data?.characterFile.adjectives || [],
    bio: data?.characterFile.bio || [],
    knowledge: data?.characterFile.knowledge || [],
    lore: data?.characterFile.lore || [],
    style: {
      all: data?.characterFile.style?.all || [],
      chat: data?.characterFile.style?.chat || [],
      post: data?.characterFile.style?.post || [],
    },
    topics: data?.characterFile.topics || [],
    postExamples: data?.characterFile.postExamples || [],
    plugins: [
      "@elizaos/plugin-twitter",
      "@elizaos/plugin-openai",
      "@elizaos/plugin-bootstrap",
      "@elizaos/plugin-sql",
    ],
    messageExamples: data?.characterFile.messageExamples || [],
    systemPrompt: data?.characterFile.system || "",
  })
}

export default router
