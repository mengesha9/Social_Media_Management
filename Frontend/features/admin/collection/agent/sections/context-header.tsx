import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Badge } from "@/components/ui/badge"
import { elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { CalendarIcon, CheckCircle2, UserIcon, XCircle } from "lucide-react"

export default function ContextHeader({
  agent,
  user,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
  user: InferSelectModel<typeof usersTable> | null
}) {
  const formatDate = (timestamp: number | Date) => {
    const date =
      typeof timestamp === "number" ? new Date(timestamp * 1000) : timestamp
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4">
      <div>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-background rounded-lg border p-3">
              <TwitterIcon className="h-8 w-8" />
            </div>
            <div>
              <h1 className="text-lg font-medium">{agent.name}</h1>
              <p className="text-muted-foreground text-sm">@{agent.username}</p>
            </div>
          </div>
          <Badge variant={agent.enabled ? "default" : "secondary"}>
            {agent.enabled ? (
              <>
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Enabled
              </>
            ) : (
              <>
                <XCircle className="mr-1 h-3 w-3" />
                Disabled
              </>
            )}
          </Badge>
        </div>
      </div>
      <div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex items-center gap-2 rounded-lg border border-gray-200 p-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <UserIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div className="text-sm">
              <p className="text-muted-foreground text-xs">Owner</p>
              <p className="font-medium">{user?.fullName || "Demo User"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-gray-200 p-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <CalendarIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div className="text-sm">
              <p className="text-muted-foreground text-xs">Created</p>
              <p className="font-medium">{formatDate(agent.createdAt)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-gray-200 p-2">
            <div className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm">
              <CalendarIcon className="text-muted-foreground h-5 w-5" />
            </div>
            <div className="text-sm">
              <p className="text-muted-foreground text-xs">Updated</p>
              <p className="font-medium">{formatDate(agent.updatedAt)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
