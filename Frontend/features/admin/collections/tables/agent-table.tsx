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

export function AgentTable() {
  // const { collectionData } = useCollection()

  // const agentItems = collectionData.data["agent-collection"] || []
  // Use dummy data instead of collection data for testing
  const agentItems = dummyAgents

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
          <TableHead className="w-[100px] flex-none" first>
            ID
          </TableHead>
          <TableHead>User ID</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Created At</TableHead>
          <TableHead>Updated At</TableHead>
          <TableHead width="100px" last className="justify-center">
            Actions
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {agentItems?.map((agent, index) => {
          const isLastRow = index === agentItems.length - 1

          return (
            <TableRow key={index}>
              <TableCell className="w-[100px] flex-none" first>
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
              <TableCell
                width="100px"
                last
                lastRow={isLastRow}
                className="justify-center"
              >
                <AgentTableActions item={agent as unknown as AgentCollectionItem} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
