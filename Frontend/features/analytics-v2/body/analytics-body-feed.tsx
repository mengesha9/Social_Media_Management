import FeedInteraction from "@/features/analytics-v2/feed/feed-interaction"
import FeedPost from "@/features/analytics-v2/feed/feed-post"

export default function AnalyticsBodyFeed() {
  return (
    <div className="col-span-7 flex flex-col gap-4 p-6 py-5 pr-0">
      <div className="flex items-center gap-4">
        <h1 className="text-md font-medium">Today</h1>
        <div className="h-px flex-1 rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-col gap-6">
        <FeedPost />
        <FeedInteraction interaction="like" />
        <FeedPost />
        <FeedPost />
        <FeedInteraction interaction="retweet" />
        <FeedPost />
      </div>
    </div>
  )
}
