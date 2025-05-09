import DashboardNav from "@/features/navigation/dashboard-nav/dashboard-nav"
// import Navigation from "@/features/navigation/main-nav/navigation"
import MobileDashboardNav from "@/features/navigation/mobile-dashboard-nav/mobile-dashboard-nav"
import MobileUserItem from "@/features/navigation/mobile-dashboard-nav/mobile-user-item"

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex max-md:flex-col max-md:pt-18">
      <div className="max-md:hidden">
        <DashboardNav />
      </div>
      <div className="md:hidden">
        <MobileDashboardNav>
          <MobileUserItem />
        </MobileDashboardNav>
      </div>
      <main className="flex-grow p-2 md:pr-4">{children}</main>
    </div>
  )
}
