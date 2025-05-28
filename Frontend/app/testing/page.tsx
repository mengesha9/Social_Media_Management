"use client"

import DomainRadarChart from "@/features/analytics/cards/domain-radar-chart"
import FeedSearchCard, {
  feedItem,
} from "@/features/analytics/cards/feed-search"

const followers: feedItem[] = [
  {
    username: "john_doe",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "jane_smith",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "tech_fan",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "coffee_lover",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "food_guru",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "travel_bug",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "sports_fan",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "photo_pro",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
]

const followings: feedItem[] = [
  {
    username: "john_doe",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "jane_smith",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "tech_fan",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "coffee_lover",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "food_guru",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "travel_bug",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "sports_fan",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
  {
    username: "photo_pro",
    profilePicture:
      "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8aGVhZHNob3R8ZW58MHx8MHx8fDA%3D",
  },
]

export default function Page() {
  return (
    <div className="grid grid-cols-4 gap-4 p-8">
      <div className="col-span-1">
        <FeedSearchCard
          title="Followers"
          placeholder="Search followers"
          users={followers}
        />
      </div>
      <div className="col-span-1">
        <FeedSearchCard
          title="Following"
          placeholder="Search following"
          users={followings}
        />
      </div>
      <div className="col-span-2">
        <DomainRadarChart />
      </div>
    </div>
  )
}

// function TopPostCardContent({ posts }: { posts: TopPost[] }) {
//   return (
//     <div className="flex h-72 flex-col gap-2 overflow-y-auto">
//       {posts.map((post, index) => (
//         <div
//           key={index}
//           className="flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-3"
//         >
//           <div className="flex flex-col gap-1">
//             <span className="text-md font-medium text-gray-900">
//               {post.content}
//             </span>
//           </div>
//           <div className="flex gap-2">
//             <div className="flex items-center gap-1 text-sm text-gray-800">
//               <HeartIcon className="h-4 w-4" />
//               {post.likes} likes
//             </div>
//             <div className="flex items-center gap-1 text-sm text-gray-800">
//               <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
//               {post.replies} replies
//             </div>
//             <div className="flex items-center gap-1 text-sm text-gray-800">
//               <ArrowPathRoundedSquareIcon className="h-4 w-4" />
//               {post.shares} shares
//             </div>
//           </div>
//         </div>
//       ))}
//     </div>
//   )
// }

// type TopPost = {
//   content: string
//   likes: number
//   replies: number
//   shares: number
// }

// const topPosts: TopPost[] = [
//   {
//     content:
//       "Just discovered an amazing new coffee roasting technique! Game changer ☕",
//     likes: 342,
//     replies: 28,
//     shares: 15,
//   },
//   {
//     content:
//       "Finally launched my photography portfolio website after months of work! 📸",
//     likes: 289,
//     replies: 45,
//     shares: 12,
//   },
//   {
//     content: "The sunset at the beach today was absolutely breathtaking 🌅",
//     likes: 567,
//     replies: 32,
//     shares: 41,
//   },
//   {
//     content:
//       "Made my grandmother's secret pasta recipe - tastes just like childhood memories 🍝",
//     likes: 423,
//     replies: 56,
//     shares: 23,
//   },
//   {
//     content:
//       "Big announcement: I'm starting my own tech podcast next month! 🎙️",
//     likes: 678,
//     replies: 89,
//     shares: 54,
//   },
//   {
//     content:
//       "Just finished reading this amazing book that completely changed my perspective 📚",
//     likes: 234,
//     replies: 67,
//     shares: 19,
//   },
//   {
//     content:
//       "Hiked to the mountain peak today - the view was worth every step! 🏔️",
//     likes: 445,
//     replies: 38,
//     shares: 27,
//   },
//   {
//     content:
//       "Successfully completed my first marathon! Months of training paid off 🏃‍♂️",
//     likes: 892,
//     replies: 124,
//     shares: 76,
//   },
// ]
