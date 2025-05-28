import { Router } from "express"
import { getTwitterClient } from "../utils/twitter-client"
import { CursoredData, Rettiwt, Tweet } from "rettiwt-api"
import { scrapeData } from "../character/scrapeData"
import { exampleJson } from "./example_json"
import { charactersTable, db } from "@squib/db"
import createInitialCharacterFileFromTweets from "../character/initial-creation/createInitialCharacterFileFromTweets"
import refineCharacterFile from "../character/refinement/refineCharacterFile"

const router = Router()

router.post("/create", async (req, res) => {
  const { username, name, websites, userId } = req.body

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

  console.log("starting creation routine")
  // dont start this asynchronously, we dont want to block the request
  creationRoutine(username, name, websites, userId)

  // this has 541 tweets inside, we will use it to test training the char files

  return res.status(200).json({ message: "Character file created" })
})

const creationRoutine = async (
  username: string,
  name: string,
  websites: string,
  userId: string
) => {
  const exData = exampleJson

  console.log("starting creation routine with example data")

  const { data, error } = await createInitialCharacterFileFromTweets(exData)

  if (!data || error) {
    console.error("Failed to create initial character file", error)
    return
  }

  console.log("refining character file now")

  // const { data: refinedData, error: refinedError } = await refineCh`aracterFile(
  //   data,
  //   exData
  // )

  // if (!refinedData || refinedError) {
  //   console.error("Failed to refine character file", refinedError)
  //   return
  // }

  try {
    console.log("We would insert this, but we are skipping it for now, ", data)
    // await db.insert(charactersTable).values({
    //   username,
    //   name,
    //   websites,
    //   userId: userId ? userId : null,
    //   error: error,
    //   finishedAt: new Date(),
    //   adjectives: data.adjectives || [],
    //   bio: data.bio || [],
    //   knowledge: data.knowledge || [],
    //   lore: data.lore || [],
    //   style: {
    //     all: data.style?.all || [],
    //     chat: data.style?.chat || [],
    //     post: data.style?.post || [],
    //   },
    //   topics: data.topics || [],
    //   postExamples: data.postExamples || [],
    //   messageExamples: data.messageExamples || [],
    //   system: data.system || "",
    // })
  } catch (error) {
    console.error(error)
  }
}

export default router
