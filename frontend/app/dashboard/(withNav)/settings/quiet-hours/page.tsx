import QuietHoursSettingsWrapper from "@/features/settings/quiet-hours/quiet-hours-settings-wrapper"
import { Suspense } from "react"

export const dynamic = "force-dynamic"

export default function page() {
  return (
    <div className="flex flex-grow flex-col gap-3">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-8">
            <div className="border-primary h-8 w-8 animate-spin rounded-full border-4 border-t-transparent" />
          </div>
        }
      >
        <QuietHoursSettingsWrapper />
      </Suspense>
    </div>
  )
}
