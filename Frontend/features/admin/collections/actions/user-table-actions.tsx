'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCollection } from '@/context/admin/collection-provider';
import { UserCollectionItem } from '@/types/collection';
import { EllipsisVertical, Eye } from 'lucide-react';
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

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={openUserSheet}
          className="flex items-center gap-2"
        >
          <Eye className="h-4 w-4" />
          View
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
