import { LoadingSpinner } from "@/components/new-dashboard/layouts/loading"

export default function DashboardLoading() {
  return (
    <div className="flex items-center justify-center h-full w-full">
      <LoadingSpinner />
    </div>
  )
}
