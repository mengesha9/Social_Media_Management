import { Button } from "@/components/ui/button"

type InteractionType = "like" | "repost"

type TempActionInfo = {
  id: string
  agentId: string
  client: string
  type: InteractionType
  status: string
  data: {
    tweet: {
      username: string
      text: string
    }
  }
  createdAt: Date
  updatedAt: Date
  postAt: Date | null
  rejectionReason: string | null
}

const content: TempActionInfo[] = [
  {
    id: "1",
    agentId: "1",
    client: "1",
    type: "like",
    status: "pending",
    data: {
      tweet: {
        username: "BranchManager",
        text: "Proud to announce our new branch opening in downtown Seattle! Come visit us at 123 Main St to learn about our expanded services. #BankingInnovation",
      },
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
  {
    id: "2",
    agentId: "1",
    client: "1",
    type: "repost",
    status: "pending",
    data: {
      tweet: {
        username: "FinanceDaily",
        text: "Local banks are making a comeback! Studies show 65% of customers prefer face-to-face banking for major financial decisions. #CommunityBanking",
      },
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
  {
    id: "3",
    agentId: "1",
    client: "1",
    type: "like",
    status: "pending",
    data: {
      tweet: {
        username: "SeattleBiz",
        text: "Which banks in Seattle offer the best small business lending programs? Looking for recommendations from fellow business owners. #SmallBusiness",
      },
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
  {
    id: "4",
    agentId: "1",
    client: "1",
    type: "repost",
    status: "pending",
    data: {
      tweet: {
        username: "TechStartupCEO",
        text: "Need a bank that understands tech startups in the Pacific Northwest. Traditional banks just don't get our business model. Any suggestions?",
      },
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
  {
    id: "5",
    agentId: "1",
    client: "1",
    type: "like",
    status: "pending",
    data: {
      tweet: {
        username: "CommunityLeader",
        text: "Great to see more banks investing in local communities! Just attended a small business workshop hosted by a neighborhood branch. #CommunityGrowth",
      },
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
  {
    id: "6",
    agentId: "1",
    client: "1",
    type: "repost",
    status: "pending",
    data: {
      tweet: {
        username: "SeattleChamber",
        text: "Join us for our annual Banking & Business Forum next month! Local banks will showcase their services for growing businesses. #SeattleBusiness",
      },
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
]

// ENFP profile data
// const enfpProfile: PersonalityProfile = {
//   name: "ENFP",
//   data: [
//     { domain: "Social (E)", score: 85, fullMark: 100 },
//     { domain: "Cognitive (N)", score: 90, fullMark: 100 },
//     { domain: "Emotional (F)", score: 80, fullMark: 100 },
//     { domain: "Flexibility (P)", score: 75, fullMark: 100 },
//   ],
//   color: "#8b5cf6", // Purple color for ENFP
// }

// // ISTJ profile data for comparison
// const istjProfile: PersonalityProfile = {
//   name: "ISTJ",
//   data: [
//     { domain: "Social (E)", score: 25, fullMark: 100 },
//     { domain: "Cognitive (N)", score: 30, fullMark: 100 },
//     { domain: "Emotional (F)", score: 35, fullMark: 100 },
//     { domain: "Flexibility (P)", score: 20, fullMark: 100 },
//   ],
//   color: "#3b82f6", // Blue color for ISTJ
// }

export function InteractionReviewForm() {
  return (
    <div className="flex h-fit w-full flex-col gap-4">
      {/* <div className="h-96">
        <RadarChartCard
          title="Domain Radar Chart"
          enfpProfile={enfpProfile}
          istjProfile={istjProfile}
        />
      </div> */}
      <div className="grid grid-cols-2 gap-4">
        {content.map((item) => (
          <InteractionReviewCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  )
}

function InteractionReviewCard({ item }: { item: TempActionInfo }) {
  const message = {
    like: "wants to like",
    repost: "wants to repost",
  }

  return (
    <div className="flex flex-col justify-between gap-3 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-2">
        <h4 className="text-sm">
          <span className="font-medium">Agent</span> {message[item.type]}
        </h4>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-800">@{item.data.tweet.username}</p>
          <p className="text-sm text-gray-800">{item.data.tweet.text}</p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm">
          Approve
        </Button>
        <Button variant="destructive" size="sm">
          Reject
        </Button>
      </div>
    </div>
  )
}
