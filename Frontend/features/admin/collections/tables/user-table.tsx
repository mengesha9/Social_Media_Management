import { UserCollectionItem } from "@/context/admin/collection-provider"
import { cn } from "@/utils/ui/utils"
import UserTableActions from "../actions/user-table-actions"

export function UserTable({ userItems }: { userItems: UserCollectionItem[] }) {
  const cellClasses =
    "p-2 px-3 border-r border-b border-gray-200 flex items-center overflow-hidden"
  const innerCellClasses = "flex-1 overflow-hidden truncate text-sm"
  const headerCellClasses = "text-sm font-medium"

  if (userItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No users found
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
          Full Name
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-2 border-b-0"
          )}
        >
          Email
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-1 border-b-0"
          )}
        >
          Plan
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-2 border-b-0"
          )}
        >
          Timezone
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
            "col-span-1 justify-end border-b-0"
          )}
        >
          Actions
        </div>
      </div>
      {userItems?.map((user, index) => {
        const isLast = index === userItems.length - 1

        return (
          <div key={index} className={cn("grid grid-cols-12")}>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{user.id}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{user.fullName}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{user.email}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-1", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{user.plan}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{user.timezone}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>
                {user.createdAt.toLocaleDateString(undefined, {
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
              <UserTableActions id={user.id} item={user} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
