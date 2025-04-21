import { FeedItem } from "@/features/analytics-v2/analytics-content"
import FeedInteraction from "@/features/analytics-v2/feed/feed-interaction"
import FeedPost from "@/features/analytics-v2/feed/feed-post"
import { AlertCircle } from "lucide-react"

export default function AnalyticsBodyFeed({ feed }: { feed: FeedItem[] }) {
  return (
    <div className="col-span-7 flex flex-col gap-4 p-6 py-5 pr-0">
      {feed.length === 0 && (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-md border border-gray-200 bg-gray-50 p-6 text-gray-900">
          <AlertCircle className="h-8 w-8 stroke-[1.5]" />
          <div className="flex flex-col gap-1 text-center">
            <h4 className="text-md font-medium">No posts found</h4>
            <p className="text-sm text-gray-500">
              No posts found. Check back soon for new posts.
            </p>
          </div>
        </div>
      )}
      {feed.length > 0 && (
        <>
          <div className="flex items-center gap-4">
            <h1 className="text-md font-medium">Today</h1>
            <div className="h-px flex-1 rounded-full bg-gray-200" />
          </div>
          <div className="flex flex-col gap-6">
            {feed.map((item, index) => (
              <AnalyticsBodyFeedItem key={index} item={item} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function AnalyticsBodyFeedItem({ item }: { item: FeedItem }) {
  switch (item.type) {
    case "post":
      return <FeedPost post={item.post} pending={item.pending} type="post" />
    case "comment":
      return (
        <FeedPost
          post={item.post}
          comment={item.comment}
          pending={item.pending}
          type="comment"
        />
      )
    case "interaction-like":
      return (
        <FeedInteraction
          interaction="like"
          post={item.post}
          pending={item.pending}
        />
      )
    case "interaction-retweet":
      return (
        <FeedInteraction
          interaction="retweet"
          post={item.post}
          pending={item.pending}
        />
      )
  }
}
