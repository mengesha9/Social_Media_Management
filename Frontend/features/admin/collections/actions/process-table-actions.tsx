'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCollection } from '@/context/admin/collection-provider';
import { deleteProcess as deleteProcessMutation } from '@/mutations/admin/collections/deleteProcess';
import { getUserPendingAccess } from '@/mutations/admin/collections/getUserPendingAccess';
import { updateUserPendingAccess } from '@/mutations/admin/collections/updateUserPendingAccess';
import { ProcessCollectionItem } from '@/types/collection';
import { toast } from '@/utils/toast';
import { EllipsisVertical, EyeIcon, PlayIcon, TrashIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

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
      toast({
        title: 'Curation started successfully',
        description: 'The curation has been started successfully',
      });
    } else {
      toast({
        title: 'Error',
        description: error,
      });
    }
  };

  const deleteProcess = async () => {
    if (!item.id) {
      toast({
        title: 'Error',
        description: 'Invalid process ID',
      });
      return;
    }

    if (!item.userId || !item.businessGoalsId) {
      toast({
        title: 'Error',
        description: 'Missing required process information',
      });
      return;
    }

    try {
      const { success, error } = await deleteProcessMutation(
        item.id,
        item.userId,
        item.businessGoalsId
      );

      if (success) {
        toast({
          title: 'Process deleted successfully',
          description: 'The process has been deleted successfully',
        });
        // Optionally refresh the page or update the UI
        window.location.reload();
      } else {
        toast({
          title: 'Error',
          description: error || 'Failed to delete process',
        });
      }
    } catch (err) {
      console.error('Delete process error:', err);
      toast({
        title: 'Error',
        description: 'An unexpected error occurred',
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
          <EyeIcon className="w-4 h-4" />
        </DropdownMenuItem>
        {pendingAccess !== 5 && (
          <DropdownMenuItem
            onClick={startCuration}
            className="flex items-center gap-2 justify-between"
          >
            Start Curation
            <PlayIcon className="w-4 h-4" />
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={deleteProcess}
          className="flex items-center gap-2 justify-between"
        >
          Delete
          <TrashIcon className="w-4 h-4" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
