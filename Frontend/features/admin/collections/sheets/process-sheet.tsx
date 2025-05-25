import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { useCollection } from '@/context/admin/collection-provider';
import { fetchSheetUser } from '@/mutations/admin/collections/fetchSheetUser';
import { updateProcessSheet } from '@/mutations/admin/collections/updateProcessSheet';
import { updateUserPendingAccess } from '@/mutations/admin/collections/updateUserPendingAccess';
import { toast } from '@/utils/toast';
import { onboardingProcessTable, usersTable } from '@squib/db';
import { InferSelectModel } from 'drizzle-orm';
import {
  BriefcaseBusiness,
  CalendarArrowUp,
  CalendarPlusIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  LeafIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function ProcessSheet() {
  const { sheetData } = useCollection();
  const [data, setData] = useState<{
    process: InferSelectModel<typeof onboardingProcessTable> | null;
    user: InferSelectModel<typeof usersTable> | null;
    pendingAccess: number | null;
  } | null>(null);
  const [step, setStep] = useState<number>(1);
  const [pendingAccessStep, setPendingAccessStep] = useState<number>(1);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isPendingAccessUpdating, setIsPendingAccessUpdating] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      if (!sheetData.data?.id) return;

      const { data, error } = await fetchSheetUser(
        sheetData.data.id,
        'process-collection'
      );

      if (error) {
        console.error(error);
        return;
      }

      setData(data);
      setStep(data?.process?.step ?? 1);
      setPendingAccessStep(data?.pendingAccess ?? 0);
    };
    fetchUser();
  }, [sheetData.data]);

  const handleUpdateStep = async () => {
    if (!data?.process?.id) return;

    setIsUpdating(true);

    try {
      const result = await updateProcessSheet(data.process.id, step);

      if (result.error) {
        console.error('Failed to update step:', result.error);
      } else {
        // Update the local data to reflect the change
        setData((prev) =>
          prev
            ? {
                ...prev,
                process: prev.process
                  ? {
                      ...prev.process,
                      step,
                      updatedAt: new Date(),
                    }
                  : null,
              }
            : null
        );
      }
    } catch (error) {
      console.error('Error updating step:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdatePendingAccess = async () => {
    if (!data?.user?.id) {
      toast({
        title: 'Error',
        description: 'User ID is not available.',
        variant: 'destructive',
      });
      return;
    }
    setIsPendingAccessUpdating(true);

    try {
      const result = await updateUserPendingAccess(
        data.user.id,
        pendingAccessStep
      );

      if (result.error) {
        toast({
          title: 'Error',
          description: result.error,
          variant: 'destructive',
        });
      } else {
        setData((prev) =>
          prev ? { ...prev, pendingAccess: pendingAccessStep } : null
        );
        toast({
          title: 'Success',
          description: 'Pending access updated',
          variant: 'success',
        });
      }
    } catch (error) {
      console.error('Error updating pending access:', error);
      toast({
        title: 'Error',
        description: 'Error updating pending access',
        variant: 'destructive',
      });
    } finally {
      setIsPendingAccessUpdating(false);
    }
  };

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
              {data.process?.createdAt.toLocaleDateString(undefined, {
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
              <CalendarArrowUp className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Updated At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {data.process?.updatedAt.toLocaleDateString(undefined, {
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
              <BriefcaseBusiness className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">
                Business Goals
              </h4>
            </div>
            <Link
              href={`/dashboard/admin/collections/process/${data.process?.id}`}
              className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 hover:underline"
            >
              View Goals
              <ExternalLinkIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
      <Separator />
      <StepManagement
        label="Pending Access Step"
        step={pendingAccessStep}
        setStep={setPendingAccessStep}
        options={[
          { label: 'Business Form', value: 0 },
          { label: 'Pending Access (<$250 ARR)', value: 1 },
          { label: 'Pending Access (>$250 ARR)', value: 2 },
          { label: 'Payment Options', value: 3 },
          { label: 'Payment Successful', value: 4 },
          { label: 'Curation Process', value: 5 },
          { label: 'Dashboard Access', value: 6 },
        ]}
        onUpdate={handleUpdatePendingAccess}
        isUpdating={isPendingAccessUpdating}
      />
      {pendingAccessStep === 5 && (
        <StepManagement
          label="Onboarding Step"
          step={step}
          setStep={setStep}
          options={[
            { label: 'Step One', value: 1 },
            { label: 'Step Two', value: 2 },
            { label: 'Step Three', value: 3 },
          ]}
          onUpdate={handleUpdateStep}
          isUpdating={isUpdating}
        />
      )}
    </div>
  );
}

interface StepManagementProps {
  label: string;
  step: number;
  setStep: (step: number) => void;
  options: StepOption[];
  onUpdate: () => void;
  isUpdating: boolean;
}

interface StepOption {
  label: string;
  value: string | number;
}

function StepManagement({
  label,
  step,
  setStep,
  options,
  onUpdate,
  isUpdating,
}: StepManagementProps) {
  const getStepLabel = (step: number) => {
    return options.find((option) => option.value === step)?.label;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h4 className="text-sm font-medium text-gray-900">{label}</h4>
      </div>
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="flex flex-1 items-center justify-between gap-2 px-3 shadow-xs"
            >
              <p className="text-sm font-medium">{getStepLabel(step)}</p>
              <ChevronDownIcon className="h-4 w-4 text-gray-700" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            {options.map((option) => (
              <DropdownMenuItem
                key={option.value}
                onClick={() => setStep(Number(option.value))}
              >
                <p>{option.label}</p>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="outline"
          className="w-24"
          onClick={onUpdate}
          disabled={isUpdating}
        >
          <p>{isUpdating ? 'Updating...' : 'Update'}</p>
        </Button>
      </div>
    </div>
  );
}
