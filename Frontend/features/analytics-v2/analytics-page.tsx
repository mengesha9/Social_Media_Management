import { AgentAnalyticsProvider } from "@/context/analytics-provider"
import { getAgentActionDateBoundaries } from "@/fetches/agent/getAgentActionDateBoundaries"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { actionsTable } from "@squib/db/src/schema/actions/action-schema"
import { InferSelectModel } from "drizzle-orm"
import { Suspense } from "react"
import AnalyticsActivity from "./sections/analytics-activity"
import AnalyticsHeader from "./sections/analytics-header"

export type ActionType = "post" | "reply" | "like" | "repost"

export type FeedAction = InferSelectModel<typeof actionsTable>

// export type PostContent = {
//   username?: string
//   content: string
//   createdAt: string
//   updatedAt: string
// }

// export type FeedItem = {
//   id: string
//   type: ActionType
//   pending: boolean
//   rejectReason: string
//   post: PostContent
//   comment?: PostContent
//   createdAt: string
//   updatedAt: string
// }

export default function AnalyticsPage({
  params,
}: {
  params: Promise<{ agent_id: string }>
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Content params={params} />
    </Suspense>
  )
}

function Skeleton() {
  return <div>Loading...</div>
}

async function Content({ params }: { params: Promise<{ agent_id: string }> }) {
  const agentId = (await params).agent_id
  const [user, agentData, dateBoundaries] = await Promise.all([
    getUserInfo(),
    getAgentInfo(agentId),
    getAgentActionDateBoundaries(agentId),
  ])

  if (agentData.error || !agentData.data) {
    return <div>Error: {agentData.error}</div>
  }
  if (user.error || !user.data) {
    return <div>Error: {user.error}</div>
  }
  if (dateBoundaries.error || !dateBoundaries.data) {
    return <div>Error: {dateBoundaries.error}</div>
  }

  return (
    <AgentAnalyticsProvider
      id={agentId}
      initialAgentData={agentData.data}
      earliestActionDate={dateBoundaries.data.earliest}
      latestActionDate={dateBoundaries.data.latest}
      user={user.data}
    >
      <div className="flex flex-col gap-8">
        <AnalyticsHeader />
        {/* <AnalyticsMetrics timeFilter={timeFilter} /> */}
        <AnalyticsActivity />
      </div>
    </AgentAnalyticsProvider>
  )
}

{
  /* <div className="mb-4 flex justify-end">
        <div className="flex gap-2 rounded-md bg-gray-100 p-1">
          <button
            onClick={() => setTimeFilter("7day")}
            className={`rounded px-3 py-1 text-sm ${
              timeFilter === "7day" ? "bg-white shadow-sm" : "text-gray-600"
            }`}
          >
            7 Days
          </button>
          <button
            onClick={() => setTimeFilter("14day")}
            className={`rounded px-3 py-1 text-sm ${
              timeFilter === "14day" ? "bg-white shadow-sm" : "text-gray-600"
            }`}
          >
            14 Days
          </button>
          <button
            onClick={() => setTimeFilter("30day")}
            className={`rounded px-3 py-1 text-sm ${
              timeFilter === "30day" ? "bg-white shadow-sm" : "text-gray-600"
            }`}
          >
            30 Days
          </button>
        </div>
        */
}

// // Transform agentActions to FeedItem format
// const feed = agentActions.map((action) => {
//   // Handle action data based on type
//   const actionData = action.data as any

//   const feedItem: FeedItem = {
//     type: mapActionTypeToFeedType(action.type),
//     pending: action.status === "pending",
//     post: {
//       username: actionData.username || undefined,
//       content: actionData.content || actionData.text || "",
//       createdAt: action.createdAt.toISOString(),
//       updatedAt: action.updatedAt.toISOString(),
//     },
//     createdAt: action.createdAt.toISOString(),
//     updatedAt: action.updatedAt.toISOString(),
//   }

//   // Add comment data if it exists
//   if (actionData.commentContent || actionData.replyText) {
//     feedItem.comment = {
//       username: actionData.commentUsername || actionData.replyAuthor,
//       content: actionData.commentContent || actionData.replyText || "",
//       createdAt: action.createdAt.toISOString(),
//       updatedAt: action.updatedAt.toISOString(),
//     }
//   }

//   return feedItem
// })
