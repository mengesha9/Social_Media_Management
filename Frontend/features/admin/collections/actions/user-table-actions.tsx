'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCollection } from '@/context/admin/collection-provider';
import { createProcess } from '@/mutations/admin/collections/createProcess';
import { UserCollectionItem } from '@/types/collection';
import { toast } from '@/utils/toast';
import { EllipsisVertical, Eye, PenIcon } from 'lucide-react';
import { useState } from 'react';

export default function UserTableActions({
  item,
}: {
  item: UserCollectionItem;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { openSheet } = useCollection();

  const openUserSheet = () => {
    openSheet({
      data: item,
      open: true,
      slug: 'user-collection',
    });
  };

  const handleCreateProcess = async () => {
    const { success, error } = await createProcess({
      email: item.email,
    });

    if (success) {
      toast({
        title: 'Process created successfully',
        description: 'The process has been created successfully',
      });
    } else {
      toast({
        title: 'Error',
        description: error,
      });
    }
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          onClick={openUserSheet}
          className="flex items-center gap-2 justify-between"
        >
          View
          <Eye className="h-4 w-4" />
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={handleCreateProcess}
          className="flex items-center gap-2 justify-between"
        >
          Create Process
          <PenIcon className="h-4 w-4" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
