"use client"

import LayoutPage, {
  LayoutPageContent,
} from "@/components/new-dashboard/layouts/layout-page"
import NoAgents from "@/components/new-dashboard/placeholders/no-agents"

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <LayoutPage>
      <LayoutPageContent className="lg:col-span-12 p-0">
        <NoAgents
          style={{
            height: "calc(100vh - 64px)",
          }}
          className="grid-cols-12"
          message="Something went wrong. Please refresh the page."
        />
      </LayoutPageContent>
    </LayoutPage>
  )
}
