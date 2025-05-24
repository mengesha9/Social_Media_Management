import { useCollection } from '@/context/admin/collection-provider';
import AgentTableActions from '../actions/agent-table-actions';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

export function AgentTable() {
  const { collectionData } = useCollection();
  const agentItems = collectionData.data['agent-collection'] || [];

  if (agentItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No agents found
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableHead>ID</TableHead>
        <TableHead>Character ID</TableHead>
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
          return (
            <TableRow key={index}>
              <TableCell width="10%" first>
                {agent.id}
              </TableCell>
              <TableCell>{agent.characterId}</TableCell>
              <TableCell>{agent.userId}</TableCell>
              <TableCell>{agent.name}</TableCell>
              <TableCell>
                {agent.createdAt.toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </TableCell>
              <TableCell>
                {agent.updatedAt.toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </TableCell>
              <TableCell width="100px" last className="justify-center">
                <AgentTableActions item={agent} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
