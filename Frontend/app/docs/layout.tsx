import { Sidebar } from "@/features/sidebar/docs-sidebar"
import LandingFooter from "@/features/landing/landing-footer"
import CursorFix from "@/features/docs/cursor-fix"
import LandingNavigation from "@/features/landing/navigation/landing-navigation"

export default async function ResourcesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="mt-32 flex flex-col">
      <LandingNavigation />
      <div className="relative mx-auto grid w-full max-w-screen-xl grid-cols-5 gap-12 px-4">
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
