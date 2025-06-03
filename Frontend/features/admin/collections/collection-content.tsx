'use client';

import { useCollection } from '@/context/admin/collection-provider';
import CollectionSheet from '@/features/admin/collections/ui/collection-sheet';
import CollectionTable from '@/features/admin/collections/ui/collection-table';
import { Loader2 } from 'lucide-react';

export default function CollectionContent() {
  const { collectionData } = useCollection();

  return (
    <>
      <div className="flex flex-col gap-2">
        {collectionData.isLoading ? (
          <div className="flex h-96 w-full items-center justify-center">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <CollectionTable />
          </div>
        )}
      </div>
      <CollectionSheet />
    </>
  );
}
