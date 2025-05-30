import { Button } from "@/components/ui/button"

type TempActionInfo = {
  id: string
  agentId: string
  client: string
  type: string
  status: string
  data: {
    replyContent: string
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
    type: "post",
    status: "pending",
    data: {
      tweet: {
        username: "DrSarah",
        text: "Frustrated with how long it takes to analyze patient scans. There has to be a better way! #Healthcare #MedTech",
      },
      replyContent:
        "Hi Dr. Sarah! Our AI-assisted diagnostic tool can reduce scan analysis time by 60%. Would love to show you how - DM us to learn more! #HealthTech #AI",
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
      tweet: {
        username: "ClinicManager_Jane",
        text: "Looking for recommendations on telemedicine platforms that actually work for small clinics. Current system is a nightmare 😫",
      },
      replyContent:
        "We specialize in telemedicine solutions for small clinics! Our platform has 99.9% uptime and was rated #1 for user-friendliness. Happy to demo our system - what's the best way to connect?",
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
      tweet: {
        username: "TechDoc_Mike",
        text: "Anyone else spending more time on paperwork than with patients? Need to find a better system for managing patient records.",
      },
      replyContent:
        "Our EMR system was designed by doctors, for doctors - cutting paperwork time by 45% on average. Check out our case studies here: [link] #HealthTech",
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
      tweet: {
        username: "HealthcareInnovator",
        text: "Rural healthcare access remains a huge challenge. We need innovative solutions that can reach remote communities effectively.",
      },
      replyContent:
        "Our mobile health platform is helping bridge the rural healthcare gap! We've connected 100k+ rural patients with specialists. Would love to discuss how we could help - DM open!",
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
      tweet: {
        username: "MedicalResearcher",
        text: "The amount of unstructured medical data we're dealing with is overwhelming. Machine learning could be the answer, but where to start?",
      },
      replyContent:
        "Our AI platform specializes in analyzing unstructured medical data! We're already helping research teams reduce analysis time by 70%. Let's connect to discuss your specific needs.",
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
      tweet: {
        username: "DigitalHealth_Pro",
        text: "Looking to upgrade our patient engagement system. Any recommendations for platforms that actually improve patient outcomes?",
      },
      replyContent:
        "Our patient engagement platform has shown a 40% improvement in medication adherence! Would love to share our case studies and discuss how we could help. Shall we schedule a call?",
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
]

// // ENFP profile data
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

export function ReplyReviewForm() {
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
          <ReplyReviewCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  )
}

function ReplyReviewCard({ item }: { item: TempActionInfo }) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-2">
        <h4 className="text-sm">
          <span className="font-medium">Agent</span> wants to reply to
        </h4>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-800">@{item.data.tweet.username}</p>
          <p className="text-sm text-gray-800">{item.data.tweet.text}</p>
        </div>
        <span className="text-sm text-gray-700">with</span>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-800">{item.data.replyContent}</p>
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
