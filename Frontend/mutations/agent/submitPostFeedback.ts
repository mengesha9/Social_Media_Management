import { PostContentFeedback, PostTempActionInfo } from "@/types/onboarding";

const tempPostContent: PostTempActionInfo[] = [
  {
    id: "1", 
    agentId: "1",
    client: "1",
    type: "post",
    status: "pending",
    data: {
      postContent: 
        "Just launched our new patient portal with enhanced security features and a more intuitive interface. Early feedback shows 92% patient satisfaction! #HealthTech #PatientExperience",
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
        "Proud to be recognized as a top healthcare innovator in 2024! Thanks to our amazing team and partners for helping us transform patient care through technology. #HealthTech #Innovation",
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
        "Join our upcoming webinar: 'Digital Transformation in Healthcare - From Theory to Practice.' Industry experts will share real implementation stories. Register: healthtech.com/webinar #Healthcare",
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
        "New case study: How our telemedicine platform helped rural clinics reduce patient wait times by 60%. Read more on our blog! #HealthTech #RuralHealth",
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
        "Excited to be exhibiting at #HealthTechExpo2024 next month! Visit booth 203 to see our latest innovations in healthcare technology. #HealthTech #Innovation",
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
    type: "post",
    status: "pending",
    data: {
      postContent:
        "New blog post: '5 Ways Technology is Revolutionizing Patient Care' - featuring insights from leading healthcare providers. Read now: healthtech.com/blog #HealthTech #Healthcare",
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
]

export const submitPostFeedback = async (
  postFeedback: PostContentFeedback[]
): Promise<{ data: PostTempActionInfo[]; error: string | null }> => {
  console.log("Submit post feedback: ", postFeedback)

  // Simulate 5 second delay
  await new Promise((resolve) => setTimeout(resolve, 500))

  // TODO: Submit post feedback and return new post content

  return { data: tempPostContent, error: null }
}
