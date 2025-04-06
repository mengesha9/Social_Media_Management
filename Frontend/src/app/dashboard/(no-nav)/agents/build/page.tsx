import BuildContent from "@/components/new-dashboard/agents/build/build-content"
import { LayoutSinglePageContent } from "@/components/new-dashboard/layouts/layout-page"
import BuildNavigation from "@/components/new-dashboard/navigation/main/build-navigation"

export default function Page() {
  return (
    <LayoutSinglePageContent className="gap-6 pb-12">
      <BuildNavigation />
      <BuildContent mode="build" />
    </LayoutSinglePageContent>
  )
}
