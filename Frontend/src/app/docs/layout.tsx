import LandingFooter from "@/components/landing/landing-footer"
import LandingNavigation from "@/components/landing/landing-navigation"
import { Sidebar } from "@/components/sidebar/docs-sidebar"

export default async function ResourcesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col pt-20">
      <LandingNavigation />
      <div className="grid grid-cols-5 gap-6 max-w-screen-xl mx-auto w-full px-4 py-16">
        <div className="col-span-1">
          <Sidebar />
        </div>
        <div className="col-span-4 mt-2">{children}</div>
      </div>
      <LandingFooter />
    </div>
  )
}
