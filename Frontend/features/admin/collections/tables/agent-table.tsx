import { AgentCollectionItem } from "@/context/admin/collection-provider"
import { cn } from "@/utils/ui/utils"
import AgentTableActions from "../actions/agent-table-actions"

export function AgentTable({
  agentItems,
}: {
  agentItems: AgentCollectionItem[]
}) {
  const cellClasses =
    "p-2 px-3 border-r border-b border-gray-200 flex items-center overflow-hidden"
  const innerCellClasses = "flex-1 overflow-hidden truncate text-sm"
  const headerCellClasses = "text-sm font-medium"

  if (agentItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No agents found
      </div>
    )
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-md border border-gray-200">
      <div className="grid grid-cols-12 border-b border-gray-200 bg-gray-50">
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-2 border-b-0"
          )}
        >
          ID
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-2 border-b-0"
          )}
        >
          Character ID
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-1 border-b-0"
          )}
        >
          User ID
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-2 border-b-0"
          )}
        >
          Name
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-2 border-b-0"
          )}
        >
          Created At
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-2 border-b-0"
          )}
        >
          Updated At
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-1 justify-end border-b-0"
          )}
        >
          Actions
        </div>
      </div>
      {agentItems?.map((agent, index) => {
        const isLast = index === agentItems.length - 1

        return (
          <div key={index} className="grid grid-cols-12">
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{agent.id}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{agent.characterId}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-1", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{agent.userId}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{agent.name}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>
                {agent.createdAt.toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </div>
            </div>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>
                {agent.updatedAt.toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </div>
            </div>
            <div
              className={cn(
                cellClasses,
                "col-span-1 justify-end",
                isLast && "border-b-0"
              )}
            >
              <AgentTableActions id={agent.id} item={agent} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
