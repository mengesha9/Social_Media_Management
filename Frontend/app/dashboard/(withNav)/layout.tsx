import Navigation from "@/features/navigation/main-nav/navigation"
import MobileDashboardNav from "@/features/navigation/mobile-dashboard-nav/mobile-dashboard-nav"

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex max-md:flex-col max-md:pt-18">
      <div className="max-md:hidden">
        <Navigation />
      </div>
      <div className="md:hidden">
        <MobileDashboardNav>
          <div>Stuff will be here</div>
        </MobileDashboardNav>
      </div>
      <main className="flex-grow p-2 pr-4">{children}</main>
    </div>
  )
}
