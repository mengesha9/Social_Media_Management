import FeedItem from "@/features/analytics-v2/feed/feed-item"
import { AlertCircle } from "lucide-react"
import { FeedAction } from "../analytics-page"

export default function AnalyticsBodyFeed({
  content,
}: {
  content: FeedAction[]
}) {
  return (
    <div className="col-span-7 flex flex-col gap-4 p-6 py-5 pr-0">
      {content.length === 0 && (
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
      {content.length > 0 && (
        <>
          <div className="flex items-center gap-4">
            <h1 className="text-md font-medium">Today</h1>
            <div className="h-px flex-1 rounded-full bg-gray-200" />
          </div>
          <div className="flex flex-col gap-6">
            {content.map((item, index) => (
              <FeedItem key={index} type={item.type} action={item} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
