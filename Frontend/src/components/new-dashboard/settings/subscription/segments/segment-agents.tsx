import SegmentCard from "@/components/new-dashboard/cards/segment-card"
import { Button } from "@/components/new-dashboard/ui/button"
import { formatDate } from "@/new-src/utils/helper"
import { BotIcon } from "lucide-react"

const extraAgents = [
  {
    id: 1,
    purchasedOn: new Date("2024-04-02").toISOString(),
    expiresOn: new Date("2024-05-02").toISOString(),
    status: "renewing",
  },
  {
    id: 2,
    purchasedOn: new Date("2024-04-03").toISOString(),
    expiresOn: new Date("2024-05-03").toISOString(),
    status: "expired",
  },
]

export function SegmentAgents() {
  const renewingAgents = extraAgents.filter(
    (agent) => agent.status === "renewing"
  )

  return (
    <SegmentCard className="p-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Agents Management</h3>
        <p className="text-sm text-gray-500">
          Here you can manage how many agents will auto-renew at the end of your
          billing cycle.
        </p>
      </div>
      <div className="flex flex-row justify-between items-center border border-gray-200 rounded-md p-4 bg-gray-50">
        <div className="flex flex-col gap-1">
          <div className="flex flex-row gap-2 items-center">
            <BotIcon className="w-4 h-4" />
            <h4 className="text-md font-medium">Extra Agents</h4>
          </div>
          <p className="text-sm text-gray-500">
            {renewingAgents.length} extra agent will auto-renew next billing
            cycle
          </p>
        </div>
        <Button size="sm">Purchase Agent</Button>
      </div>
      <div className="flex flex-col gap-3">
        {extraAgents.map((agent, index) => (
          <div
            className="flex flex-row justify-between gap-2 items-center border border-gray-200 rounded-md px-3 py-2"
            key={index}
          >
            <div className="flex flex-row gap-6 items-center">
              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-gray-50 border border-gray-200">
                <BotIcon className="w-6 h-6" />
              </div>
              <div className="flex flex-row items-center gap-2 border border-gray-200 rounded-md px-3 py-2">
                <p className="text-xs text-gray-500">Purchased On: </p>
                <p className="text-xs font-medium">
                  {formatDate(new Date(agent.purchasedOn))}
                </p>
              </div>
              <div className="flex flex-row items-center gap-2 border border-gray-200 rounded-md px-3 py-2">
                <p className="text-xs text-gray-500">
                  {agent.status === "renewing" ? "Renews On: " : "Expires On: "}
                </p>
                <p className="text-xs font-medium">
                  {formatDate(new Date(agent.expiresOn))}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant={
                agent.status === "renewing" ? "destructive-outline" : "outline"
              }
            >
              {agent.status === "renewing"
                ? "Cancel Renewal"
                : "Restore Renewal"}
            </Button>
          </div>
        ))}
      </div>
    </SegmentCard>
  )
}
