import { agentMetricsTable, agentTopTweetsTable, db } from "@squib/db"
import { and, eq } from "drizzle-orm"
import { Router } from "express"

const router = Router()

interface PostBody {
  likesReceivedCount: number
  repliesReceivedCount: number
  repostsReceivedCount: number
  tweets: AnalyticsResultTweet[]
}

interface AnalyticsResultTweet {
  createdAt: string
  id: string
  likes: number
  reply_count: number
  retweet_count: number
  text: string
  permanentUrl: string
}

/**
 * @swagger
 * /analytics/update-table/{agentId}:
 *   post:
 *     summary: Update agent metrics and top tweets
 *     description: Updates the metrics and top tweets for a specific agent
 *     tags: [Analytics]
 *     parameters:
 *       - in: path
 *         name: agentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The ID of the agent
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/AnalyticsUpdateTableRequestBody"
 *     responses:
 *       200:
 *         description: Successfully updated metrics and top tweets
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Successfully updated table
 *       400:
 *         description: Missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post("/update-table/:agentId", async (req, res) => {
  const agentId = req.params.agentId
  const {
    likesReceivedCount,
    repliesReceivedCount,
    repostsReceivedCount,
    tweets,
  } = req.body as PostBody

  if (
    likesReceivedCount === undefined ||
    repliesReceivedCount === undefined ||
    repostsReceivedCount === undefined ||
    tweets === undefined ||
    agentId === undefined
  ) {
    console.error(
      `[${Object.keys(req.body).join(", ")}${agentId ? `, ${agentId}` : ""}] was present, needs likesReceivedCount, repliesReceivedCount, repostsReceivedCount, tweets, and agentId`
    )

    return res.status(400).json({
      error: "Missing data body",
    })
  }

  try {
    await Promise.all([
      updateMetrics(
        agentId,
        likesReceivedCount,
        repliesReceivedCount,
        repostsReceivedCount
      ),
      updateTopTweets(agentId, tweets),
    ])

    res.json({ message: "Successfully updated table" })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: "Failed to update table" })
  }
})

export default router

const updateMetrics = async (
  agentId: string,
  likesReceivedCount: number,
  repliesReceivedCount: number,
  repostsReceivedCount: number
) => {
  try {
    const currentTime = new Date()
    currentTime.setMinutes(0, 0, 0)

    await db
      .insert(agentMetricsTable)
      .values({
        time: currentTime,
        agentId: agentId,
        client: "twitter",
        likesReceivedCount: likesReceivedCount,
        repliesReceivedCount: repliesReceivedCount,
        repostsReceivedCount: repostsReceivedCount,
      })
      .onConflictDoUpdate({
        target: [
          agentMetricsTable.time,
          agentMetricsTable.agentId,
          agentMetricsTable.client,
        ],
        set: {
          likesReceivedCount: likesReceivedCount,
          repliesReceivedCount: repliesReceivedCount,
          repostsReceivedCount: repostsReceivedCount,
        },
        setWhere: and(
          eq(agentMetricsTable.time, currentTime),
          eq(agentMetricsTable.agentId, agentId),
          eq(agentMetricsTable.client, "twitter")
        ),
      })
  } catch (error) {
    console.error(error)
    throw error
  }
}

const updateTopTweets = async (
  agentId: string,
  tweets: AnalyticsResultTweet[]
) => {
  try {
    // First, delete all existing top tweets for this agent
    await db
      .delete(agentTopTweetsTable)
      .where(eq(agentTopTweetsTable.agentId, agentId))

    // Insert the top tweets
    if (tweets.length > 0) {
      const values = tweets.map((tweet) => ({
        agentId,
        tweet: tweet.text,
        likesCount: tweet.likes,
        repliesCount: tweet.reply_count,
        repostsCount: tweet.retweet_count,
        postedAt: new Date(tweet.createdAt),
        tweetUrl: tweet.permanentUrl,
      }))

      await db.insert(agentTopTweetsTable).values(values)
    }
  } catch (error) {
    console.error(error)
    throw error
  }
}
