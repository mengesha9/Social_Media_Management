import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquareIcon className="h-5 w-5" />
            Message Examples
          </CardTitle>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquareIcon className="h-5 w-5" />
            Post Examples
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {agent.postExamples?.map((post, index) => (
              <div key={index} className="rounded-lg border p-3">
                <p className="text-sm">{post}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpenIcon className="h-5 w-5" />
            Knowledge Base
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {agent.knowledge?.map((item, index) => (
              <li key={index} className="flex items-center gap-2 text-sm">
                <span className="bg-primary block h-1.5 w-1.5 rounded-full" />
                {renderKnowledgeItem(item)}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
