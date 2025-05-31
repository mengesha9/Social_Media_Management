"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { useCollection } from "@/context/admin/collection-provider"
import ProcessTableActions from "@/features/admin/collections/actions/process-table-actions"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/features/admin/collections/tables/table"
import { ProcessCollectionItem } from "@/types/collection"

export function ProcessTable({
  checkboxes,
  showActions = true,
  activeId,
  setActiveId,
  filterNoAgent = false,
  data,
}: {
  checkboxes?: boolean
  showActions?: boolean
  activeId?: string | null
  setActiveId?: (id: string | null) => void
  filterNoAgent?: boolean
  data?: ProcessCollectionItem[]
}) {
  const { collectionData } = useCollection()
  let processItems = data || collectionData.data["process-collection"] || []

  // Filter to show only processes without agents if requested
  if (filterNoAgent) {
    processItems = processItems.filter(process => !process.agentId)
  }

  const handleCheckboxChange = (processId: string, checked: boolean) => {
    if (setActiveId) {
      setActiveId(checked ? processId : null)
    }
  }

  if (processItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        {filterNoAgent ? "No processes without agents found" : "No processes found"}
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {checkboxes && <TableHead width="60px" first />}
          <TableHead width="100px" first={!checkboxes}>
            ID
          </TableHead>
          <TableHead width="100px">User ID</TableHead>
          <TableHead>Full Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Agent ID</TableHead>
          <TableHead>Step</TableHead>
          <TableHead>Created At</TableHead>
          <TableHead>Updated At</TableHead>
          {showActions && (
            <TableHead width="100px" last className="justify-center">
              Actions
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {processItems.length > 0 &&
          processItems?.map((process, index) => {
            const isLastRow = index === processItems.length - 1
            const isActive = checkboxes && activeId === process.id

            return (
              <TableRow key={index} className={isActive ? "bg-gray-50" : ""}>
                {checkboxes && (
                  <TableCell
                    width="60px"
                    className="flex justify-center"
                    first
                    lastRow={isLastRow}
                  >
                    <Checkbox 
                      className="size-4" 
                      checked={activeId === process.id}
                      onCheckedChange={(checked) => handleCheckboxChange(process.id, checked as boolean)}
                    />
                  </TableCell>
                )}
                <TableCell width="100px" lastRow={isLastRow} first={!checkboxes}>
                  {process.id}
                </TableCell>
                <TableCell width="100px">{process.userId}</TableCell>
                <TableCell>{process.user?.fullName}</TableCell>
                <TableCell>{process.user?.email}</TableCell>
                <TableCell>{process.agentId ? process.agentId : "—"}</TableCell>
                <TableCell>{process.step}</TableCell>
                <TableCell>
                  {process.createdAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell>
                  {process.updatedAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </TableCell>
                {showActions && (
                  <TableCell
                    width="100px"
                    last
                    lastRow={isLastRow}
                    className="justify-center"
                  >
                    <ProcessTableActions item={process} />
                  </TableCell>
                )}
              </TableRow>
            )
          })}
      </TableBody>
    </Table>
  )
}
