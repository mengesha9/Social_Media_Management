import { useCollection } from "@/context/admin/collection-provider"
import { fetchSheetUser } from "@/mutations/admin/collections/fetchSheetUser"
import { toast } from "@/utils/toast"
import { elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { BotIcon, CalendarArrowUp, CalendarPlusIcon } from "lucide-react"
import { useEffect, useState } from "react"

export default function AgentSheet() {
  const { sheetData } = useCollection()

  const [data, setData] = useState<{
    agent: InferSelectModel<typeof elizaAgentTable> | null
    user: InferSelectModel<typeof usersTable> | null
  } | null>(null)

  useEffect(() => {
    const fetchAgent = async () => {
      if (!sheetData.data?.id) return
      const { data, error } = await fetchSheetUser(
        sheetData.data.id,
        "agent-collection"
      )

      if (error) {
        toast({
          title: "No agent found",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }

      setData(data)
    }

    fetchAgent()
  }, [sheetData.data])

  if (!data || !data.agent || !data.user) return null

  return (
    <div className="flex flex-col gap-4 p-3">
      {/* Agent Header */}
      <div className="flex items-center gap-3 rounded-md border border-gray-200 p-2">
        <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 bg-white p-2">
          <BotIcon className="h-6 w-6 text-gray-700" />
        </div>
        <div className="flex flex-col">
          <p className="text-md font-medium">{data.agent?.name}</p>
          <p className="text-sm text-gray-500">Agent ID: {data.agent?.id}</p>
        </div>
      </div>

      {/* Agent Details */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarPlusIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Created At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {new Date(data.agent?.createdAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarArrowUp className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Updated At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {new Date(data.agent?.updatedAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
