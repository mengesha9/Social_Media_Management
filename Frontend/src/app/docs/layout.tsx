import LandingNavigation from "@/components/landing/landing-navigation"
import { Sidebar } from "@/components/sidebar/docs-sidebar"
import LandingFooter from "@/components/landing/landing-footer"
import CursorFix from "@/components/docs/cursor-fix"

export default async function ResourcesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col mt-32">
      <LandingNavigation />
      <div className="relative grid grid-cols-5 gap-12 max-w-screen-xl mx-auto w-full px-4">
        <div className="col-span-1 h-full pb-32">
          <Sidebar className="sticky top-32 left-4" />
        </div>
        <div
          className="col-span-4 h-full pb-32"
          style={{ minHeight: "calc(100vh - 180px)" }}
        >
          {children}
        </div>
      </div>
      <LandingFooter />
      <CursorFix />
    </div>
  )
}
