import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { PaletteIcon } from "lucide-react"

export default function StyleTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PaletteIcon className="h-5 w-5" />
          Communication Style
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {agent.style?.all && agent.style.all.length > 0 && (
          <div>
            <h4 className="mb-2 font-medium">General Style</h4>
            <ul className="space-y-1">
              {agent.style.all.map((item, index) => (
                <li
                  key={index}
                  className="text-muted-foreground flex items-start gap-2 text-sm"
                >
                  <span className="bg-primary mt-1.5 block h-1.5 w-1.5 rounded-full" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        {agent.style?.chat && agent.style.chat.length > 0 && (
          <div>
            <h4 className="mb-2 font-medium">Chat Style</h4>
            <ul className="space-y-1">
              {agent.style.chat.map((item, index) => (
                <li
                  key={index}
                  className="text-muted-foreground flex items-start gap-2 text-sm"
                >
                  <span className="bg-primary mt-1.5 block h-1.5 w-1.5 rounded-full" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        {agent.style?.post && agent.style.post.length > 0 && (
          <div>
            <h4 className="mb-2 font-medium">Post Style</h4>
            <ul className="space-y-1">
              {agent.style.post.map((item, index) => (
                <li
                  key={index}
                  className="text-muted-foreground flex items-start gap-2 text-sm"
                >
                  <span className="bg-primary mt-1.5 block h-1.5 w-1.5 rounded-full" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
