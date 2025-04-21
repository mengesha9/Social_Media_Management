import { PostContent } from "@/features/analytics-v2/analytics-content"
import FeedInteraction from "@/features/analytics-v2/feed/feed-interaction"
import FeedPost from "@/features/analytics-v2/feed/feed-post"

type FeedItem = {
  type: "post" | "comment" | "interaction-like" | "interaction-retweet"
  pending: boolean
  post: PostContent
  comment?: PostContent
}

const feed: FeedItem[] = [
  {
    type: "post",
    pending: true,
    post: {
      username: "@TechInnovate",
      content:
        "As we grow, I've been reflecting on what truly defines our company culture. Is it our commitment to innovation, our dedication to customer success, or perhaps our focus on employee well-being? I believe the strongest companies build their foundation on values that balance all three. What values do you think are non-negotiable for modern businesses?",
      likes: 87,
      comments: 42,
      retweets: 35,
    },
  },
  {
    type: "comment",
    pending: true,
    post: {
      username: "@TechInnovate",
      content:
        "As we grow, I've been reflecting on what truly defines our company culture. Is it our commitment to innovation, our dedication to customer success, or perhaps our focus on employee well-being? I believe the strongest companies build their foundation on values that balance all three. What values do you think are non-negotiable for modern businesses?",
      likes: 87,
      comments: 42,
      retweets: 35,
    },
    comment: {
      username: "@TechInnovate",
      content:
        "As we grow, I've been reflecting on what truly defines our company culture. Is it our commitment to innovation, our dedication to customer success, or perhaps our focus on employee well-being? I believe the strongest companies build their foundation on values that balance all three. What values do you think are non-negotiable for modern businesses?",
    },
  },
  {
    type: "interaction-like",
    pending: true,
    post: {
      username: "@TechInnovate",
      content:
        "As we grow, I've been reflecting on what truly defines our company culture. Is it our commitment to innovation, our dedication to customer success, or perhaps our focus on employee well-being? I believe the strongest companies build their foundation on values that balance all three. What values do you think are non-negotiable for modern businesses?",
      likes: 87,
      comments: 42,
      retweets: 35,
    },
  },
  {
    type: "interaction-retweet",
    pending: true,
    post: {
      username: "@TechInnovate",
      content:
        "As we grow, I've been reflecting on what truly defines our company culture. Is it our commitment to innovation, our dedication to customer success, or perhaps our focus on employee well-being? I believe the strongest companies build their foundation on values that balance all three. What values do you think are non-negotiable for modern businesses?",
      likes: 87,
      comments: 42,
      retweets: 35,
    },
  },
]

export default function AnalyticsBodyFeed() {
  return (
    <div className="col-span-7 flex flex-col gap-4 p-6 py-5 pr-0">
      <div className="flex items-center gap-4">
        <h1 className="text-md font-medium">Today</h1>
        <div className="h-px flex-1 rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-col gap-6">
        {feed.map((item) => (
          <FeedItem key={item.type} item={item} />
        ))}
      </div>
    </div>
  )
}

function FeedItem({ item }: { item: FeedItem }) {
  switch (item.type) {
    case "post":
      return <FeedPost post={item.post} />
    case "comment":
      return <FeedPost post={item.post} comment={item.comment} />
    case "interaction-like":
      return <FeedInteraction interaction="like" post={item.post} />
    case "interaction-retweet":
      return <FeedInteraction interaction="retweet" post={item.post} />
  }
}
