'use client';

import { useCollection } from '@/context/admin/collection-provider';
import CreateProcess from '@/features/admin/collections/actions/create-process';
import { AgentTable } from '@/features/admin/collections/tables/agent-table';
import { CharacterTable } from '@/features/admin/collections/tables/character-table';
import { ProcessTable } from '@/features/admin/collections/tables/process-table';
import { UserTable } from '@/features/admin/collections/tables/user-table';

const COLLECTION_CONFIG = {
  'user-collection': {
    title: 'User Collection',
    description:
      'This collection contains all the users who have registered for the platform.',
    Table: UserTable,
    Action: undefined,
  },
  'process-collection': {
    title: 'Processing Collection',
    description:
      'This collection contains all the processing steps for the users.',
    Table: ProcessTable,
    Action: CreateProcess,
  },
  'character-collection': {
    title: 'Character Collection',
    description:
      'This collection contains all the characters for the platform.',
    Table: CharacterTable,
    Action: undefined,
  },
  'agent-collection': {
    title: 'Agent Collection',
    description: 'This collection contains all the agents for the platform.',
    Table: AgentTable,
    Action: undefined,
  },
} as const;

export default function CollectionTable() {
  const { collectionData } = useCollection();

  const config = COLLECTION_CONFIG[collectionData.activeCollection];
  const Action = config.Action;
  const Table = config.Table;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">{config.title}</h2>
          <p className="text-sm text-gray-500">{config.description}</p>
        </div>
        {Action && <Action />}
      </div>
      <Table />
    </div>
  );
}
