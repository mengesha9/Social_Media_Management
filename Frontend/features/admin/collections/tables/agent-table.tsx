import { useCollection } from "@/context/admin/collection-provider"
import AgentTableActions from "../actions/agent-table-actions"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table"

export function AgentTable() {
  const { collectionData } = useCollection()
  const agentItems = collectionData.data["agent-collection"] || []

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
        {/* <TableHead className="w-[42px] flex-none" first>
          <Checkbox disabled />
        </TableHead> */}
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
      </TableHeader>
      <TableBody>
        {agentItems?.map((agent, index) => {
          const isLastRow = index === agentItems.length - 1

          return (
            <TableRow key={index}>
              {/* <TableCell
                first
                lastRow={isLastRow}
                className="w-[42px] flex-none"
              >
                <Checkbox disabled />
              </TableCell> */}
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
                <AgentTableActions item={agent} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
