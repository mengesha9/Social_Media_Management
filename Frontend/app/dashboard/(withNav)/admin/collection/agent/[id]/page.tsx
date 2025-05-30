import PageHeader from "@/components/interface/page-header"
import AgentProvider from "@/context/admin/agent-provider"
import AgentPageContext from "@/features/admin/collection/agent/agent-page-context"
import { Suspense } from "react"
// import { getAgent } from "@/mutations/admin/collections/getAgent"
import { elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"

// Dummy data for development
const dummyAgent = {
  id: "agent_dummy_123",
  name: "Customer Support AI",
  username: "support_bot",
  enabled: true,
  userId: null,
  createdAt: Date.now() / 1000,
  updatedAt: Date.now() / 1000,
  system:
    "You are a helpful and professional customer support agent. You assist users with their questions and concerns in a friendly and efficient manner.",
  bio: [
    "Professional AI assistant",
    "Expert in customer service",
    "Available 24/7 to help",
  ],
  topics: [
    "customer service",
    "technical support",
    "product inquiries",
    "billing",
  ],
  adjectives: [
    "helpful",
    "professional",
    "friendly",
    "efficient",
    "knowledgeable",
  ],
  messageExamples: [
    [
      { user: "Customer", content: { text: "I need help with my order" } },
      {
        user: "Support Bot",
        content: {
          text: "I'd be happy to help you with your order. Could you please provide your order number?",
        },
      },
    ],
    [
      { user: "Customer", content: { text: "How do I reset my password?" } },
      {
        user: "Support Bot",
        content: {
          text: "To reset your password, click on 'Forgot Password' on the login page and follow the instructions sent to your email.",
        },
      },
    ],
  ],
  postExamples: [
    "📢 Our support team is here to help! Reach out anytime you need assistance.",
    "💡 Tip: You can track your order status in real-time through your account dashboard.",
    "🎉 New feature alert! Now you can chat with us directly through the mobile app.",
  ],
  knowledge: [
    "customer_service_guidelines.pdf",
    "product_catalog_2024.json",
    "faq_database.md",
    { path: "shared_knowledge/policies.txt", shared: true },
  ],
  plugins: [],
  settings: {
    model: "gpt-4",
    TWITTER_USERNAME: "@support_bot",
    TWITTER_PASSWORD: "",
    TWITTER_EMAIL: "",
    TWITTER_POST_INTERVAL_MIN: 3600,
    TWITTER_POST_INTERVAL_MAX: 7200,
    MAX_POSTS_PER_DAY: 5,
    MAX_QUOTES_PER_DAY: 10,
    MAX_LIKES_PER_DAY: 50,
    MAX_REPOSTS_PER_DAY: 20,
    MAX_REPLIES_PER_DAY: 100,
    POST_BEHAVIOR: "auto",
    QUOTE_BEHAVIOR: "auto",
    LIKE_BEHAVIOR: "auto",
    REPOST_BEHAVIOR: "auto",
    REPLY_BEHAVIOR: "auto",
  },
  style: {
    all: [
      "Always be polite and professional",
      "Use clear and concise language",
    ],
    chat: [
      "Respond promptly",
      "Ask clarifying questions when needed",
      "End with next steps",
    ],
    post: [
      "Use emojis appropriately",
      "Keep posts under 280 characters",
      "Include helpful tips",
    ],
  },
} as InferSelectModel<typeof elizaAgentTable>

const dummyUser = {
  id: "user_dummy_123",
  fullName: "John Doe",
  email: "john.doe@example.com",
  createdAt: new Date(),
  emailVerified: true,
  plan: "free" as const,
  timezone: "UTC",
  agentLimit: 3,
} as InferSelectModel<typeof usersTable>

export default async function AgentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  // const { data, error } = await getAgent(id)

  // if (error || !data) {
  //   console.error("Error in getAgent:", error)
  //   return (
  //     <div className="p-6">
  //       <PageHeader>Agent Not Found</PageHeader>
  //       <p className="text-muted-foreground">
  //         The requested agent could not be found. Error: {error}
  //       </p>
  //     </div>
  //   )
  // }

  return (
    <AgentProvider initialData={{ agent: dummyAgent, user: dummyUser }}>
      <PageHeader>Agent Details</PageHeader>
      <Suspense fallback={<div className="p-6">Loading agent details...</div>}>
        <AgentPageContext id={id} />
      </Suspense>
    </AgentProvider>
  )
}
