import { ReplyContentFeedback, ReplyTempActionInfo } from "@/types/onboarding";

const tempReplyContent: ReplyTempActionInfo[] = [
  {
    id: "1",
    agentId: "1", 
    client: "1",
    type: "post",
    status: "pending",
    data: {
      tweet: {
        username: "HealthTechBuyer",
        text: "Evaluating new patient scheduling systems. Current one is clunky and patients hate it. Any recommendations? #HealthTech",
      },
      replyContent: 
        "Our scheduling platform was built with patient experience in mind - 95% satisfaction rate! Would love to show you how we've simplified booking for 500+ clinics. DM to schedule a demo?",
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
        username: "HospitalCIO",
        text: "Data security keeping me up at night. Need a HIPAA-compliant solution that doesn't slow down our workflows. Suggestions welcome.",
      },
      replyContent:
        "Security shouldn't come at the cost of efficiency! Our platform offers military-grade encryption while maintaining lightning-fast access. Let's discuss how we protect 1000+ healthcare providers.",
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
        username: "LabManager",
        text: "Drowning in lab reports. Need a better way to manage and share results with physicians. Manual process is killing productivity.",
      },
      replyContent:
        "Imagine cutting your lab reporting time in half! Our automated system streamlines result sharing while ensuring accuracy. 200+ labs have already made the switch. Want to see how it works?",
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
        username: "ClinicOwner",
        text: "Small practice here - need affordable tech solutions that actually work. Can't keep throwing money at systems that underdeliver.",
      },
      replyContent:
        "We get it - small practices need big value! Our all-in-one platform starts at just $199/month with no hidden fees. 90-day money-back guarantee. Interested in learning more?",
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
        username: "DigitalPharmacist",
        text: "Looking for innovative ways to improve medication adherence. Current reminder system isn't cutting it. Patients need something more engaging.",
      },
      replyContent:
        "Our smart medication management system uses AI to personalize reminders and track adherence patterns. Early users seeing 80% improvement in compliance. DM to learn about our pharmacy program!",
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
      tweet: {
        username: "TelehealthDoc",
        text: "Need better virtual waiting room solution. Current setup is confusing patients and creating scheduling chaos. #HealthTech #Telehealth",
      },
      replyContent:
        "Transform your virtual waiting room experience! Our intuitive platform reduces patient confusion and no-shows by 40%. See why 300+ telehealth providers trust us - book a quick demo?",
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    postAt: null,
    rejectionReason: null,
  },
]

export const submitReplyFeedback = async (
  replyFeedback: ReplyContentFeedback[]
): Promise<{ data: ReplyTempActionInfo[]; error: string | null }> => {
  console.log("Submit reply feedback: ", replyFeedback)

  // Simulate 5 second delay
  await new Promise((resolve) => setTimeout(resolve, 500))

  // TODO: Submit reply feedback and return new reply content

  return { data: tempReplyContent, error: null }
}
