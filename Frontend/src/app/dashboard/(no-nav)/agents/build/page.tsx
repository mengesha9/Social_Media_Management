import BuildContent from "@/components/new-dashboard/agents/build/build-content"
import BuildHeader from "@/components/new-dashboard/agents/build/build-header"
import { LayoutSinglePageContent } from "@/components/new-dashboard/layouts/layout-page"
import BuildNavigation from "@/components/new-dashboard/navigation/main/build-navigation"

export default function Page() {
  return (
    <LayoutSinglePageContent className="gap-8">
      <BuildNavigation />
      <BuildHeader />
      <BuildContent />
    </LayoutSinglePageContent>
  )
}
