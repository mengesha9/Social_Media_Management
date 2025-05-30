import { Badge } from "@/components/ui/badge"
import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { BookOpenIcon, MessageSquareIcon } from "lucide-react"

export default function BehaviorTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  const renderKnowledgeItem = (
    item: string | { path: string; shared?: boolean }
  ) => {
    if (typeof item === "string") {
      return item
    }
    return (
      <span className="flex items-center gap-1">
        {item.path}
        {item.shared && (
          <Badge variant="outline" className="ml-1 text-xs">
            Shared
          </Badge>
        )}
      </span>
    )
  }

  type MessageExample = {
    user: string
    content: { text: string } | Record<string, unknown>
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <MessageSquareIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Message Examples</p>
            </div>
          </div>
          <div>
            {agent.messageExamples?.map((conversation, convIndex) => (
              <div
                key={convIndex}
                className="mb-6 space-y-3 rounded-lg border p-4"
              >
                {conversation.map((message: MessageExample, msgIndex: number) => (
                  <div key={msgIndex} className="flex items-start gap-3">
                    <div className="text-sm font-medium">{message.user}:</div>
                    <div className="text-muted-foreground flex-1 text-sm">
                      {typeof message.content === "object" &&
                      "text" in message.content
                        ? (message.content as { text: string }).text
                        : JSON.stringify(message.content)}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <MessageSquareIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Post Examples</p>
            </div>
          </div>
          <div>
            <div className="space-y-2">
              {agent.postExamples?.map((post, index) => (
                <div key={index} className="rounded-lg border p-3">
                  <p className="text-sm">{post}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4 md:col-span-2">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <BookOpenIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Knowledge Base</p>
            </div>
          </div>
          <div>
            <ul className="space-y-2">
              {agent.knowledge?.map((item, index) => (
                <li key={index} className="flex items-center gap-2 text-sm">
                  <span className="bg-primary block h-1.5 w-1.5 rounded-full" />
                  {renderKnowledgeItem(item)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
