import { Router } from "express"
import { getTwitterClient } from "../utils/twitter-client"
import { CursoredData, Rettiwt, Tweet } from "rettiwt-api"

const router = Router()

const TEMP_COOKIE =
  "a2R0PWtTS1BnOFc5Y05QWmRocHNIVUV4TWdsclNQRFkydEttSFV1UDFSYVU7YXV0aF90b2tlbj1jNWYwY2VmNDljZDliZTg2YWQ0ZWE5YTdkMGEzYWJhMDIwZDY3MzM4O2N0MD1kZmVmY2M0ZmEwODViMDI5OWU5ZTRiZGIzMWE5ODQ1YjRiZWI1NjhhMjUzNmFmODljZmJiMjU2ZGQ4YzdhNWUzYjM3NGMyNTUxMjVjNTg5NTAwNjgwMDA1ZGUzODBkMWZhYTAxZjEyODFiNDMwMDFjOGFiMjhkZmZiZjI1OWM3NzgzYmFhNmZlZTZjYjQ1ZTIyNzc5ZDFiOTNkZWY1MWU0O3R3aWQ9dSUzRDE2OTYyOTg1OTM0MjUwMTA2ODg7"

router.post("/create", async (req, res) => {
  const { username, email, password, userId } = req.body

  if (!username || !email || !password || !userId) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  // my id is 1696298593425010688
  // matts username is themattgacek
  // his id is 1455973527308341256
  // jared palmer is 44936471
  // const client = await getTwitterClient(userId, TEMP_COOKIE)
  // const client = new Rettiwt()
  const client = new Rettiwt({ apiKey: TEMP_COOKIE })

  let cursor = null

  let fullTimeline = []
  let loopCount = 0
  let retryCount = 0
  const startTime = Date.now()
  while (true) {
    loopCount++
    console.log(`loopCount: ${loopCount}`)

    await new Promise((resolve) =>
      setTimeout(resolve, Math.floor(Math.random() * 5000) + 2000)
    )

    if (loopCount >= 200) {
      console.log(`breaking. Loop count is ${loopCount}`)
      break
    }

    let timeline = {} as CursoredData<Tweet>
    if (cursor) {
      timeline = await client.user.timeline("44936471", 20, cursor)
    } else {
      timeline = await client.user.timeline("44936471", 20)
    }
    cursor = timeline.next
    if (timeline.list.length === 1) {
      console.log(`Breaking, timeline empty TWID: ${timeline.list[0].id}`)
      retryCount++
      if (retryCount >= 3) {
        console.log(`Breaking now.`)
        break
      }
      continue
    }
    fullTimeline.push(...timeline.list)
  }

  // remove duplicates by the item.id
  const uniqueTimeline = fullTimeline.filter(
    (item, index, self) => index === self.findIndex((t) => t.id === item.id)
  )

  console.log(
    `removed ${fullTimeline.length - uniqueTimeline.length} duplicates`
  )

  const endTime = Date.now()
  const duration = endTime - startTime
  console.log(`Time taken: ${duration} milliseconds`)

  return res
    .status(200)
    .json({ count: uniqueTimeline.length, timeline: uniqueTimeline })
})

export default router
