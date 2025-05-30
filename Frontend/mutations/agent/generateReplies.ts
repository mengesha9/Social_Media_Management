import { ReplyTempActionInfo } from "@/types/onboarding";

const tempReplyContent: ReplyTempActionInfo[] = [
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

export const generateReplies = async ({
  agentId,
}: {
  agentId: string
}): Promise<{ data: ReplyTempActionInfo[] | null; error: string | null }> => {
  try {
    console.log("Generating post content for agent", agentId)

    // const agent = await db.query.elizaAgentTable.findFirst({
    //   where: eq(elizaAgentTable.id, agentId),
    // })

    // if (!agent) {
    //   return { data: null, error: "Agent not found" }
    // }

    // TODO: Generate post content

    return { data: tempReplyContent, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to generate post content" }
  }
}
