import { Checkbox } from "@/components/ui/checkbox"
import { useCollection } from "@/context/admin/collection-provider"
import { AgentCollectionItem } from "@/types/collection"
import AgentTableActions from "../actions/agent-table-actions"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table"

export function AgentTable({
  checkboxes,
  showActions = true,
  activeId,
  setActiveId,
  data,
}: {
  checkboxes?: boolean
  showActions?: boolean
  activeId?: string | null
  setActiveId?: (id: string | null) => void
  data?: AgentCollectionItem[]
}) {
  const { collectionData } = useCollection()
  const agentItems = data || collectionData.data["agent-collection"] || []

  const handleCheckboxChange = (agentId: string, checked: boolean) => {
    if (setActiveId) {
      setActiveId(checked ? agentId : null)
    }
  }

  if (agentItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No agents found
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {checkboxes && <TableHead width="60px" first></TableHead>}
          <TableHead width="100px" first={!checkboxes}>
            ID
          </TableHead>
          <TableHead>User ID</TableHead>
          <TableHead>Name</TableHead>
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
        {agentItems?.map((agent, index) => {
          const isLastRow = index === agentItems.length - 1
          const isActive = checkboxes && activeId === agent.id

          return (
            <TableRow key={index} className={isActive ? "bg-gray-50" : ""}>
              {checkboxes && (
                <TableCell
                  width="60px"
                  className="flex items-center justify-center"
                  first
                  lastRow={isLastRow}
                >
                  <Checkbox
                    className="size-4"
                    checked={activeId === agent.id}
                    onCheckedChange={(checked) =>
                      handleCheckboxChange(agent.id, checked as boolean)
                    }
                  />
                </TableCell>
              )}
              <TableCell width="100px" first={!checkboxes} lastRow={isLastRow}>
                {agent.id}
              </TableCell>
              <TableCell>{agent.userId}</TableCell>
              <TableCell>{agent.name}</TableCell>
              <TableCell>
                {new Date(agent.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </TableCell>
              <TableCell>
                {new Date(agent.updatedAt).toLocaleDateString(undefined, {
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
                  <AgentTableActions
                    item={agent as unknown as AgentCollectionItem}
                  />
                </TableCell>
              )}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
