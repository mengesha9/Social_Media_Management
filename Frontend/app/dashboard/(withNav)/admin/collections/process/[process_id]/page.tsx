import PageHeader from '@/components/interface/page-header';
import { ProcessDisplay } from '@/features/admin/displays/process/process-display';
import { fetchProcessInformation } from '@/mutations/admin/collections/fetchProcessInformation';
import { Suspense } from 'react';

export default async function ProcessPage({
  params,
}: {
  params: Promise<{ process_id: string }>;
}) {
  const { process_id } = await params;

  const { data } = await fetchProcessInformation(process_id);

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <PageHeader>Process Details</PageHeader>
      <ProcessDisplay displayData={data || null} />
    </Suspense>
  );
}
