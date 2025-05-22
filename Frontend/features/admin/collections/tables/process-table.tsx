import { ProcessCollectionItem } from "@/context/admin/collection-provider"
import { cn } from "@/utils/ui/utils"
import ProcessTableActions from "../actions/process-table-actions"

export function ProcessTable({
  processItems,
}: {
  processItems: ProcessCollectionItem[]
}) {
  const cellClasses =
    "p-2 px-3 border-r border-b border-gray-200 flex items-center overflow-hidden"
  const innerCellClasses = "flex-1 overflow-hidden truncate text-sm"
  const headerCellClasses = "text-sm font-medium"

  if (processItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No processes found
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
          Agent ID
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-1 border-b-0"
          )}
        >
          Registered
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-1 border-b-0"
          )}
        >
          Step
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
            "col-span-1 justify-center border-r-0 border-b-0"
          )}
        >
          Actions
        </div>
      </div>
      {processItems.length > 0 &&
        processItems?.map((process, index) => {
          const isLast = index === processItems.length - 1

          return (
            <div key={index} className="grid grid-cols-12">
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{process.id}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{process.userId}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {process.agentId ? process.agentId : "—"}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {process.isRegistered ? "Yes" : "No"}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{process.step}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {process.createdAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {process.updatedAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1 justify-center",
                  isLast && "border-b-0"
                )}
              >
                <ProcessTableActions item={process} />
              </div>
            </div>
          )
        })}
    </div>
  )
}
