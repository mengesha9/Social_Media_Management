import { Badge } from "@/components/ui/badge"
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import { elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { BotIcon, CalendarIcon, CheckCircle2, UserIcon, XCircle } from "lucide-react"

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
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-background rounded-lg border p-3">
              <BotIcon className="h-8 w-8" />
            </div>
            <div>
              <CardTitle className="text-2xl">{agent.name}</CardTitle>
              <CardDescription>@{agent.username}</CardDescription>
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
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex items-center gap-2">
            <UserIcon className="text-muted-foreground h-4 w-4" />
            <div className="text-sm">
              <p className="text-muted-foreground">Owner</p>
              <p className="font-medium">{user?.fullName || "Demo User"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <CalendarIcon className="text-muted-foreground h-4 w-4" />
            <div className="text-sm">
              <p className="text-muted-foreground">Created</p>
              <p className="font-medium">{formatDate(agent.createdAt)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <CalendarIcon className="text-muted-foreground h-4 w-4" />
            <div className="text-sm">
              <p className="text-muted-foreground">Updated</p>
              <p className="font-medium">{formatDate(agent.updatedAt)}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
