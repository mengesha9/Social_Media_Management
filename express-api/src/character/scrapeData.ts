import { CursoredData, Tweet, Rettiwt } from "rettiwt-api"

const TEMP_COOKIE =
  "a2R0PWtTS1BnOFc5Y05QWmRocHNIVUV4TWdsclNQRFkydEttSFV1UDFSYVU7YXV0aF90b2tlbj1jNWYwY2VmNDljZDliZTg2YWQ0ZWE5YTdkMGEzYWJhMDIwZDY3MzM4O2N0MD1kZmVmY2M0ZmEwODViMDI5OWU5ZTRiZGIzMWE5ODQ1YjRiZWI1NjhhMjUzNmFmODljZmJiMjU2ZGQ4YzdhNWUzYjM3NGMyNTUxMjVjNTg5NTAwNjgwMDA1ZGUzODBkMWZhYTAxZjEyODFiNDMwMDFjOGFiMjhkZmZiZjI1OWM3NzgzYmFhNmZlZTZjYjQ1ZTIyNzc5ZDFiOTNkZWY1MWU0O3R3aWQ9dSUzRDE2OTYyOTg1OTM0MjUwMTA2ODg7"

export const scrapeData = async ({
  username,
  id,
}: {
  username?: string
  id?: string
}) => {
  if (!username && !id) {
    return { data: null, error: "Username or id is required" }
  }

  const client = new Rettiwt({ apiKey: TEMP_COOKIE })

  let usableId = id
  if (username && !id) {
    const details = await client.user.details(username)
    if (!details) {
      return { data: null, error: "User not found" }
    }
    usableId = details.id
  }

  let fullTimeline = []
  let cursor = null
  let loopCount = 0
  let retryCount = 0
  const startTime = Date.now()
  while (true) {
    loopCount++
    console.log(`loopCount: ${loopCount}`)

    await new Promise((resolve) =>
      setTimeout(resolve, Math.floor(Math.random() * 5000) + 2000)
    )

    if (loopCount >= 30) {
      console.log(`breaking. Loop count is ${loopCount}`)
      break
    }
    let timeline = {} as CursoredData<Tweet>

    try {
      if (cursor) {
        timeline = await client.user.timeline("44936471", 20, cursor)
      } else {
        timeline = await client.user.timeline("44936471", 20)
      }
    } catch (error) {
      console.error(error)
      break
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

  const uniqueTimeline = fullTimeline.filter(
    (item, index, self) => index === self.findIndex((t) => t.id === item.id)
  )

  console.log(
    `removed ${fullTimeline.length - uniqueTimeline.length} duplicates`
  )

  const endTime = Date.now()
  const duration = endTime - startTime
  console.log(`Time taken: ${duration} milliseconds`)

  return { data: uniqueTimeline, error: null }
}
