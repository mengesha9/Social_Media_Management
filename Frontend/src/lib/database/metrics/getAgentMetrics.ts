import { db } from "@/db"
import { agentMetricsTable } from "@/db/schema"
import { desc, eq, InferSelectModel } from "drizzle-orm"

// table measures in hours, so length 24 is 1 day
export async function getAgentMetrics(id: string, length: number = 24) {
  try {
    const [metrics, previousMetrics] = await Promise.all([
      db.query.agentMetricsTable.findMany({
        where: eq(agentMetricsTable.agentId, id),
        orderBy: desc(agentMetricsTable.time),
        limit: length,
      }),
      db.query.agentMetricsTable.findMany({
        where: eq(agentMetricsTable.agentId, id),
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
      data: { metrics: null, changePercentage: null, currentSum: null },
      error: e,
    }
  }
}

export type AgentMetricsRow = InferSelectModel<typeof agentMetricsTable>
export type ChangePercentage = Omit<
  AgentMetricsRow,
  "agentId" | "client" | "time"
>
export type CurrentSum = Omit<AgentMetricsRow, "agentId" | "client" | "time">
