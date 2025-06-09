import { Button } from "@/components/ui/button"
import { useCollection } from "@/context/admin/collection-provider"
import { elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { BotIcon, CalendarArrowUp, CalendarPlusIcon, ExternalLinkIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

export default function AgentSheet() {
  const { sheetData } = useCollection()

  const [data, setData] = useState<{
    agent: InferSelectModel<typeof elizaAgentTable> | null
    user: InferSelectModel<typeof usersTable> | null
  } | null>(null)

  useEffect(() => {
    // Dummy data for development/testing
    const dummyData = {
      agent: {
        id: "agent_12345",
        name: "Customer Support Bot",
        enabled: true,
        userId: "user_67890",
        createdAt: Math.floor(new Date("2024-01-15T10:30:00Z").getTime() / 1000), // numberTimestamp
        updatedAt: Math.floor(new Date("2024-03-10T14:45:00Z").getTime() / 1000), // numberTimestamp
        username: "supportbot",
        system: "You are a helpful customer support agent",
        bio: ["Friendly AI assistant", "Here to help with your questions"],
        messageExamples: [
          [
            { user: "{{user1}}", content: { text: "I need help with my order" } },
            { user: "Customer Support Bot", content: { text: "I'd be happy to help you with your order. Can you please provide your order number?" } }
          ]
        ],
        postExamples: ["How can I assist you today?", "Feel free to ask any questions!"],
        topics: ["customer service", "orders", "support"],
        adjectives: ["helpful", "friendly", "professional"],
        knowledge: ["customer_service_handbook.pdf", "faq.md"],
        plugins: [],
        settings: {
          model: "gpt-4",
          TWITTER_USERNAME: "",
          TWITTER_PASSWORD: "",
          TWITTER_EMAIL: "",
          TWITTER_POST_INTERVAL_MIN: 300,
          TWITTER_POST_INTERVAL_MAX: 1800,
          MAX_QUOTES_PER_DAY: 10,
          MAX_LIKES_PER_DAY: 50,
          MAX_REPOSTS_PER_DAY: 20,
          MAX_REPLIES_PER_DAY: 30,
          MAX_POSTS_PER_DAY: 5,
          QUOTE_BEHAVIOR: "auto" as const,
          POST_BEHAVIOR: "auto" as const,
          LIKE_BEHAVIOR: "auto" as const,
          REPOST_BEHAVIOR: "auto" as const,
          REPLY_BEHAVIOR: "auto" as const
        },
        style: {
          all: ["Be polite and professional"],
          chat: ["Keep responses concise"],
          post: ["Use friendly tone"]
        }
      },
      user: {
        id: "user_67890",
        fullName: "John Smith",
        email: "john.smith@example.com",
        createdAt: new Date("2024-01-10T09:00:00Z"), // regular timestamp
        emailVerified: true,
        stripeCustomerId: "cus_12345",
        plan: "free" as const,
        timezone: "America/New_York",
        agentLimit: 3
      }
    }

    setData(dummyData)

    // Original fetching logic (commented out for dummy data)
    /*
    const fetchAgent = async () => {
      if (!sheetData.data?.id) return
      const { data, error } = await fetchSheetUser(
        sheetData.data.id,
        "agent-collection"
      )

      if (error) {
        toast({
          title: "No agent found",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }

      setData(data)
    }

    fetchAgent()
    */
  }, [sheetData.data])

  if (!data || !data.agent || !data.user) return null

  return (
    <div className="flex flex-col gap-4 p-3">
      {/* Agent Header */}
      <div className="flex items-center gap-3 rounded-md border border-gray-200 p-2">
        <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 bg-white p-2">
          <BotIcon className="h-6 w-6 text-gray-700" />
        </div>
        <div className="flex flex-col">
          <p className="text-md font-medium">{data.agent?.name}</p>
          <p className="text-sm text-gray-500">Agent ID: {data.agent?.id}</p>
        </div>
      </div>

      {/* View Agent Button */}
      <Link href={`/dashboard/admin/collection/agent/${data.agent?.id}`}>
        <Button className="w-full" variant="outline">
          <ExternalLinkIcon className="mr-2 h-4 w-4" />
          View Agent Details
        </Button>
      </Link>

      {/* Agent Details */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarPlusIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Created At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {new Date(data.agent?.createdAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarArrowUp className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Updated At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {new Date(data.agent?.updatedAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
