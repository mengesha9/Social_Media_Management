import { Checkbox } from "@/components/ui/checkbox"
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

const dummyAgents = [
  {
    id: "agt_123456",
    userId: "usr_789012",
    name: "Sales Assistant",
    createdAt: "2024-01-15T10:30:00Z",
    updatedAt: "2024-01-20T15:45:00Z",
  },
  {
    id: "agt_234567",
    userId: "usr_890123",
    name: "Customer Support Agent",
    createdAt: "2024-01-10T09:15:00Z",
    updatedAt: "2024-01-18T11:20:00Z",
  },
  {
    id: "agt_345678",
    userId: "usr_901234",
    name: "Marketing Bot",
    createdAt: "2024-01-05T14:20:00Z",
    updatedAt: "2024-01-16T16:30:00Z",
  },
]

export function AgentTable({
  checkboxes,
  showActions = true,
  activeId,
  setActiveId,
}: {
  checkboxes?: boolean
  showActions?: boolean
  activeId?: string | null
  setActiveId?: (id: string | null) => void
}) {
  // const { collectionData } = useCollection()

  // const agentItems = collectionData.data["agent-collection"] || []
  // Use dummy data instead of collection data for testing
  const agentItems = dummyAgents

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
          {checkboxes && <TableHead width="60px" first />}
          <TableHead className="w-[100px]" first={!checkboxes}>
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
                  className="flex justify-center"
                  first
                  lastRow={isLastRow}
                >
                  <Checkbox 
                    className="size-4" 
                    checked={activeId === agent.id}
                    onCheckedChange={(checked) => handleCheckboxChange(agent.id, checked as boolean)}
                  />
                </TableCell>
              )}
              <TableCell
                className="w-[100px]"
                first={!checkboxes}
                lastRow={isLastRow}
              >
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
