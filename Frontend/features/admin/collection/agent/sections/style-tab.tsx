import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { MessageSquareIcon, PaletteIcon, PenToolIcon } from "lucide-react"

export default function StyleTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {agent.style?.all && agent.style.all.length > 0 && (
          <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-2">
              <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
                <PaletteIcon className="text-muted-foreground h-5 w-5" />
              </div>
              <div>
                <p className="text-muted-foreground text-xs">General Style</p>
              </div>
            </div>
            <div>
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
          </div>
        )}

        {agent.style?.chat && agent.style.chat.length > 0 && (
          <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-2">
              <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
                <MessageSquareIcon className="text-muted-foreground h-5 w-5" />
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Chat Style</p>
              </div>
            </div>
            <div>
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
          </div>
        )}

        {agent.style?.post && agent.style.post.length > 0 && (
          <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-2">
              <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
                <PenToolIcon className="text-muted-foreground h-5 w-5" />
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Post Style</p>
              </div>
            </div>
            <div>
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
          </div>
        )}
      </div>
    </div>
  )
}
