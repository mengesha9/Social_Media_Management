import { Button } from "@/components/ui/button"

type TempActionInfo = {
  id: string
  agentId: string
  client: string
  type: string
  status: string
  data: { postContent: string }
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
    type: "post",
    status: "pending",
    data: {
      postContent:
        "Excited to share our latest research on improving patient outcomes through AI-assisted diagnostics! #HealthTech #AI",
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
    type: "post",
    status: "pending",
    data: {
      postContent:
        "Join us next week for a webinar on the future of telemedicine. We'll be discussing emerging trends and best practices in remote patient care. Register now at healthtech.com/webinar #Healthcare",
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
    type: "post",
    status: "pending",
    data: {
      postContent:
        "Check out our new blog post on transforming healthcare delivery through technology. #HealthTech",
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
    type: "post",
    status: "pending",
    data: {
      postContent:
        "We're thrilled to announce our new partnership with @HealthOrg. Together, we'll work to improve access to digital health solutions across the country. #Partnership #HealthTech",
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
    type: "post",
    status: "pending",
    data: {
      postContent:
        "Our latest AI diagnostic tool has shown promising results in early testing. #Healthcare #AI",
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: "Claims need verification before posting",
  },
  {
    id: "6",
    agentId: "1",
    client: "1",
    type: "post",
    status: "pending",
    data: {
      postContent:
        "We're hiring healthcare professionals! Join our innovative team working at the intersection of healthcare and technology. DM for details. #Hiring #HealthcareCareers",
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

export function PostReviewForm() {
  return (
    <div className="h-fit flex flex-col gap-4">
      {/* <div className="h-96">
        <RadarChartCard
          title="Domain Radar Chart"
          enfpProfile={enfpProfile}
          istjProfile={istjProfile}
        />
      </div> */}
      <div className="grid grid-cols-2 gap-4">
        {content.map((item) => (
          <PostReviewCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  )
}

function PostReviewCard({ item }: { item: TempActionInfo }) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-2">
        <h4 className="text-sm">
          <span className="font-medium">Agent</span> wants to post
        </h4>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-700">{item.data.postContent}</p>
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
