import { Badge } from "@/components/ui/badge"
import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { BrainIcon, HashIcon, SparklesIcon, UserIcon } from "lucide-react"

export default function ProfileTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  const getBioArray = (bio: string | string[] | null | undefined): string[] => {
    if (!bio) return []
    return Array.isArray(bio) ? bio : [bio]
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <BrainIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">System Prompt</p>
            </div>
          </div>
          <div>
            <p className="bg-muted rounded-lg p-4 text-sm whitespace-pre-wrap">
              {agent.system}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <UserIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Bio</p>
            </div>
          </div>
          <div>
            <ul className="space-y-2">
              {getBioArray(agent.bio).map((item: string, index: number) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="bg-primary mt-1 block h-1.5 w-1.5 rounded-full" />
                  <span className="text-sm">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <HashIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Topics</p>
            </div>
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              {agent.topics?.map((topic, index) => (
                <Badge key={index} variant="secondary">
                  {topic}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <SparklesIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Adjectives</p>
            </div>
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              {agent.adjectives?.map((adj, index) => (
                <Badge key={index} variant="outline">
                  {adj}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
