import { PostTempActionInfo } from "@/types/onboarding";

const tempPostContent: PostTempActionInfo[] = [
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

export const generatePost = async ({
  agentId,
}: {
  agentId: string
}): Promise<{ data: PostTempActionInfo[] | null; error: string | null }> => {
  try {
    console.log("Generating post content for agent", agentId)

    // const agent = await db.query.elizaAgentTable.findFirst({
    //   where: eq(elizaAgentTable.id, agentId),
    // })

    // if (!agent) {
    //   return { data: null, error: "Agent not found" }
    // }

    // TODO: Generate post content

    return { data: tempPostContent, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to generate post content" }
  }
}
