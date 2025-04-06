import { desc, eq } from "drizzle-orm"
import { getUserInfo } from "../user/getUserInfo"
import { agentMetricsTable } from "@/db/schema"
import { db } from "@/db"

export async function getAgentMetrics(agentId: string, length: number = 24) {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "User not found" }
    }
    const userAgentIds = data.agents.map((agent) => agent.id)
    if (!userAgentIds.includes(agentId)) {
      return { data: null, error: "Agent not found" }
    }
    const [metrics, previousMetrics] = await Promise.all([
      db.query.agentMetricsTable.findMany({
        where: eq(agentMetricsTable.agentId, agentId),
        orderBy: desc(agentMetricsTable.time),
        limit: length,
      }),
      db.query.agentMetricsTable.findMany({
        where: eq(agentMetricsTable.agentId, agentId),
        orderBy: desc(agentMetricsTable.time),
        limit: length,
        offset: length,
      }),
    ])
    const currentSum = metrics.reduce(
      (acc, metric) => {
        return {
          likesSentCount: acc.likesSentCount + metric.likesSentCount,
          postsSentCount: acc.postsSentCount + metric.postsSentCount,
          repliesSentCount: acc.repliesSentCount + metric.repliesSentCount,
          repostsSentCount: acc.repostsSentCount + metric.repostsSentCount,
          likesReceivedCount:
            acc.likesReceivedCount + metric.likesReceivedCount,
          repliesReceivedCount:
            acc.repliesReceivedCount + metric.repliesReceivedCount,
          repostsReceivedCount:
            acc.repostsReceivedCount + metric.repostsReceivedCount,
        }
      },
      {
        likesSentCount: 0,
        postsSentCount: 0,
        repliesSentCount: 0,
        repostsSentCount: 0,
        likesReceivedCount: 0,
        repliesReceivedCount: 0,
        repostsReceivedCount: 0,
      }
    )
    const previousSum = previousMetrics.reduce(
      (acc, metric) => {
        return {
          likesSentCount: acc.likesSentCount + metric.likesSentCount,
          postsSentCount: acc.postsSentCount + metric.postsSentCount,
          repliesSentCount: acc.repliesSentCount + metric.repliesSentCount,
          repostsSentCount: acc.repostsSentCount + metric.repostsSentCount,
          likesReceivedCount:
            acc.likesReceivedCount + metric.likesReceivedCount,
          repliesReceivedCount:
            acc.repliesReceivedCount + metric.repliesReceivedCount,
          repostsReceivedCount:
            acc.repostsReceivedCount + metric.repostsReceivedCount,
        }
      },
      {
        likesSentCount: 0,
        postsSentCount: 0,
        repliesSentCount: 0,
        repostsSentCount: 0,
        likesReceivedCount: 0,
        repliesReceivedCount: 0,
        repostsReceivedCount: 0,
      }
    )
    let changePercentage = {
      likesSentCount: NaN,
      postsSentCount: NaN,
      repliesSentCount: NaN,
      repostsSentCount: NaN,
      likesReceivedCount: NaN,
      repliesReceivedCount: NaN,
      repostsReceivedCount: NaN,
    }
    if (metrics.length === previousMetrics.length) {
      changePercentage = {
        likesSentCount:
          ((currentSum.likesSentCount - previousSum.likesSentCount) /
            previousSum.likesSentCount) *
          100,
        postsSentCount:
          ((currentSum.postsSentCount - previousSum.postsSentCount) /
            previousSum.postsSentCount) *
          100,
        repliesSentCount:
          ((currentSum.repliesSentCount - previousSum.repliesSentCount) /
            previousSum.repliesSentCount) *
          100,
        repostsSentCount:
          ((currentSum.repostsSentCount - previousSum.repostsSentCount) /
            previousSum.repostsSentCount) *
          100,
        likesReceivedCount:
          ((currentSum.likesReceivedCount - previousSum.likesReceivedCount) /
            previousSum.likesReceivedCount) *
          100,
        repliesReceivedCount:
          ((currentSum.repliesReceivedCount -
            previousSum.repliesReceivedCount) /
            previousSum.repliesReceivedCount) *
          100,
        repostsReceivedCount:
          ((currentSum.repostsReceivedCount -
            previousSum.repostsReceivedCount) /
            previousSum.repostsReceivedCount) *
          100,
      }
    }
    return { data: { metrics, changePercentage, currentSum }, error: null }
  } catch (e) {
    console.error(e)
    return {
      data: null,
      error: "Failed to get agent metrics",
    }
  }
}
