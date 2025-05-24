'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { useCollection } from '@/context/admin/collection-provider';
import ProcessTableActions from '@/features/admin/collections/actions/process-table-actions';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/features/admin/collections/tables/table';

export function ProcessTable() {
  const { collectionData } = useCollection();
  const processItems = collectionData.data['process-collection'] || [];

  if (processItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No processes found
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="flex-none w-[42px]" first>
            <Checkbox disabled />
          </TableHead>
          <TableHead className="flex-none w-[100px]">ID</TableHead>
          <TableHead>User ID</TableHead>
          <TableHead>Agent ID</TableHead>
          <TableHead>Registered</TableHead>
          <TableHead>Step</TableHead>
          <TableHead>Created At</TableHead>
          <TableHead>Updated At</TableHead>
          <TableHead width="100px" last className="justify-center">
            Actions
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {processItems.length > 0 &&
          processItems?.map((process, index) => {
            const isLastRow = index === processItems.length - 1;

            return (
              <TableRow key={index}>
                <TableCell
                  first
                  lastRow={isLastRow}
                  className="flex-none w-[42px]"
                >
                  <Checkbox disabled />
                </TableCell>
                <TableCell className="flex-none w-[100px]">
                  {process.id}
                </TableCell>
                <TableCell>{process.userId}</TableCell>
                <TableCell>{process.agentId ? process.agentId : '—'}</TableCell>
                <TableCell>{process.isRegistered ? 'Yes' : 'No'}</TableCell>
                <TableCell>{process.step}</TableCell>
                <TableCell>
                  {process.createdAt.toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </TableCell>
                <TableCell>
                  {process.updatedAt.toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </TableCell>
                <TableCell
                  width="100px"
                  last
                  lastRow={isLastRow}
                  className="justify-center"
                >
                  <ProcessTableActions item={process} />
                </TableCell>
              </TableRow>
            );
          })}
      </TableBody>
    </Table>
  );
}
