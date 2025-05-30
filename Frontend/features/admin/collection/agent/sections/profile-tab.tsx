import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BrainIcon className="h-5 w-5" />
            System Prompt
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="bg-muted rounded-lg p-4 text-sm whitespace-pre-wrap">
            {agent.system}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="h-5 w-5" />
            Bio
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {getBioArray(agent.bio).map((item: string, index: number) => (
              <li key={index} className="flex items-start gap-2">
                <span className="bg-primary mt-1 block h-1.5 w-1.5 rounded-full" />
                <span className="text-sm">{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HashIcon className="h-5 w-5" />
            Topics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {agent.topics?.map((topic, index) => (
              <Badge key={index} variant="secondary">
                {topic}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SparklesIcon className="h-5 w-5" />
            Adjectives
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {agent.adjectives?.map((adj, index) => (
              <Badge key={index} variant="outline">
                {adj}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
