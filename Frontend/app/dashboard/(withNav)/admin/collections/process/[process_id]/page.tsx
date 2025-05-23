import { ProcessDisplay } from "@/features/admin/displays/process/process-display"
import { fetchProcessInformation } from "@/mutations/admin/collections/fetchProcessInformation"
import { Suspense } from "react"

export default async function ProcessPage({
  params,
}: {
  params: Promise<{ process_id: string }>
}) {
  const { process_id } = await params

  const { data, error } = await fetchProcessInformation(process_id)

  if (error || !data) {
    return <div>Error: {error ?? "Process not found"}</div>
  }

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ProcessDisplay displayData={data} />
    </Suspense>
  )
}
