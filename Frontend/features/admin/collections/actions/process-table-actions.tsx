'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCollection } from '@/context/admin/collection-provider';
import { getUserPendingAccess } from '@/mutations/admin/process/getUserPendingAccess';
import { updateUserPendingAccess } from '@/mutations/admin/process/updateUserPendingAccess';
import { ProcessCollectionItem } from '@/types/collection';
import { EllipsisVertical } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

export default function ProcessTableActions({
  item,
}: {
  item: ProcessCollectionItem;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { openSheet } = useCollection();
  const [pendingAccess, setPendingAccess] = useState<number | null>(null);

  const openUserSheet = () => {
    openSheet({
      data: item,
      open: true,
      slug: 'process-collection',
    });
  };

  useEffect(() => {
    const fetchUser = async () => {
      const { data, error } = await getUserPendingAccess(item.userId);

      if (data && !error) {
        setPendingAccess(data);
      }
    };
    fetchUser();
  }, [item.userId]);

  const startCuration = async () => {
    const { success, error } = await updateUserPendingAccess(item.userId, 5);

    console.log(success, error);

    if (success) {
      toast.success('Curation started successfully');
    } else {
      toast.error(error);
    }
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={openUserSheet}>View</DropdownMenuItem>
        {pendingAccess !== 5 && (
          <DropdownMenuItem onClick={startCuration}>
            Start Curation
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
