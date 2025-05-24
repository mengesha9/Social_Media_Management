import { Router } from "express"
import { getTwitterClient } from "../utils/twitter-client"
import { CursoredData, Rettiwt, Tweet } from "rettiwt-api"
import { scrapeData } from "../character/scrapeData"
import { exampleJson } from "./example_json"
import createCharacterFile from "../character/createCharacterFile"

const router = Router()

router.post("/create", async (req, res) => {
  const { username, email, password, userId } = req.body

  if (!username || !email || !password || !userId) {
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

  // this has 541 tweets inside, we will use it to test training the char files
  const exData = exampleJson

  console.log("creating character file")
  const { data, error } = await createCharacterFile(exData)
  if (error) {
    return res
      .status(500)
      .json({ error: `Error creating character file: ${error}` })
  }
  return res.status(200).json(data)
})

export default router
