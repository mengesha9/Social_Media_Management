import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import AgentCard from "@/features/agent/agent-card/agent-card"
import { UserBuckets } from "@/fetches/user/getUserBuckets"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { cn } from "@/utils/ui/utils"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

export default function AgencyBucketPopover({
  bucket,
  user,
}: {
  bucket: UserBuckets[number]
  user: UserInfo<{ withCredentials: true }>
}) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState<"reddit" | "linkedin" | "twitter" | null>(null)
  const hasRedditAgent = bucket.agents.some((agent) => agent.client === "reddit")
  const hasLinkedInAgent = bucket.agents.some((agent) => agent.client === "linkedin")
  const hasTwitterAgent = bucket.agents.some((agent) => agent.client === "twitter")

  const handleAddAgent = async (client: "reddit" | "linkedin" | "twitter") => {
    setIsLoading(client)
    const { data, error } = await createNewAgent(client, "agency", bucket.id)
    setIsLoading(null)
    if (error || !data) {
      toast.error("Failed to create agent")
      return
    }
    router.push(`/build-agent/${data.id}/setup`)
  }

  return (
    <div className="flex flex-col gap-2">
      <h4 className="font-display text-md font-medium">Bucket Agents</h4>
      <p>TODO: put a quick view of some charts idk</p>
      <p>TODO: a list of seats on this bucket</p>
      <div className="grid grid-cols-3 gap-2">
        {hasRedditAgent ? (
          <AgentCard
            inBucket
            agent={
              bucket.agents.find((agent) => agent.client === "reddit") as AgentInfo<{
                withCredentials: true
                withIsDraft: true
              }>
            }
            user={user}
          />
        ) : (
          <div
            onClick={() => handleAddAgent("reddit")}
            className={cn(
              "hover:bg-background-elevated flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border p-2",
              isLoading !== null && "pointer-events-none opacity-75",
            )}
          >
            {isLoading === "reddit" ? (
              <Loader2 className="size-6 animate-spin" />
            ) : (
              <RedditIcon className="size-6" />
            )}
            <p className="text-sm font-medium">Create Reddit Agent</p>
          </div>
        )}
        {hasLinkedInAgent ? (
          <AgentCard
            inBucket
            agent={
              bucket.agents.find((agent) => agent.client === "linkedin") as AgentInfo<{
                withCredentials: true
                withIsDraft: true
              }>
            }
            user={user}
          />
        ) : (
          <div
            onClick={() => handleAddAgent("linkedin")}
            className={cn(
              "hover:bg-background-elevated flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border p-2",
              isLoading !== null && "pointer-events-none opacity-75",
            )}
          >
            {isLoading === "linkedin" ? (
              <Loader2 className="size-6 animate-spin" />
            ) : (
              <LinkedinIcon className="size-6" />
            )}
            <p className="text-sm font-medium">Create LinkedIn Agent</p>
          </div>
        )}
        {hasTwitterAgent ? (
          <AgentCard
            inBucket
            agent={
              bucket.agents.find((agent) => agent.client === "twitter") as AgentInfo<{
                withCredentials: true
                withIsDraft: true
              }>
            }
            user={user}
          />
        ) : (
          <div
            onClick={() => handleAddAgent("twitter")}
            className={cn(
              "hover:bg-background-elevated flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border p-2",
              isLoading !== null && "pointer-events-none opacity-75",
            )}
          >
            {isLoading === "twitter" ? (
              <Loader2 className="size-6 animate-spin" />
            ) : (
              <TwitterIcon className="size-6" />
            )}
            <p className="text-sm font-medium">Create Twitter Agent</p>
          </div>
        )}
      </div>
      <div className="mt-2 ml-auto">
        <Link href={`/dashboard/organization/clients/${bucket.id}`}>
          <Button variant="ghost" hoverArrow>
            View Bucket
          </Button>
        </Link>
      </div>
    </div>
  )
}
