import { useCollection } from '@/context/admin/collection-provider';
import { fetchSheetUser } from '@/mutations/admin/collections/fetchSheetUser';
import { toast } from '@/utils/toast';
import { usersTable } from '@squib/db';
import { InferSelectModel } from 'drizzle-orm';
import {
  BotIcon,
  CalendarPlusIcon,
  CircleCheckIcon,
  LeafIcon,
  WalletIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';

export default function UserSheet() {
  const { sheetData } = useCollection();

  const [data, setData] = useState<{
    user: InferSelectModel<typeof usersTable> | null;
  } | null>(null);

  useEffect(() => {
    const fetchUser = async () => {
      if (!sheetData.data?.id) return;
      const { data, error } = await fetchSheetUser(
        sheetData.data.id,
        'user-collection'
      );

      if (error) {
        toast({
          title: 'No user found',
          description: 'Please try again later',
          variant: 'destructive',
        });
        return;
      }

      setData(data);
    };
    fetchUser();
  }, [sheetData.data]);

  if (!data) return null;

  return (
    <div className="flex flex-col gap-4 p-3">
      <div className="flex items-center gap-3 rounded-md border border-gray-200 p-2">
        <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 bg-white p-2">
          <p className="text-2xl font-medium">
            {data.user?.fullName
              ?.split(' ')
              .map((name) => name[0])
              .join('')}
          </p>
        </div>
        <div className="flex flex-col">
          <p className="text-md font-medium">{data.user?.fullName}</p>
          <p className="text-sm text-gray-500">{data.user?.email}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarPlusIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Created At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {data.user?.createdAt.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LeafIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">
                Current Plan
              </h4>
            </div>
            <p className="text-sm text-gray-500">
              {data.user?.plan
                ? data.user.plan.charAt(0).toUpperCase() +
                  data.user.plan.slice(1)
                : '-'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CircleCheckIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">
                Email Verified
              </h4>
            </div>
            <p className="text-sm text-gray-500">
              {data.user?.emailVerified ? 'Yes' : 'No'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WalletIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Customer ID</h4>
            </div>
            <p className="text-sm text-gray-500">
              {data.user?.stripeCustomerId}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BotIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Agent Limit</h4>
            </div>
            <p className="text-sm text-gray-500">{data.user?.agentLimit}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
