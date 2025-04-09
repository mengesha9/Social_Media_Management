import DashboardNav from "@/features/navigation/dashboard-nav/dashboard-nav"
// import DashboardNavMobile from "@/features/navigation/dashboard-nav/dashboard-nav-mobile"

export default function layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen gap-3">
      <>
        <header className="sticky top-0 hidden h-full w-56 flex-shrink-0 flex-col p-2 pr-0 lg:flex xl:w-77">
          <DashboardNav />
        </header>
        {/* <header className="sticky top-0 flex h-full w-56 flex-shrink-0 flex-col p-2 pr-0 lg:hidden xl:w-77">
          <DashboardNavMobile />
        </header> */}
      </>
      <main className="flex h-full flex-grow flex-col p-2 pr-4">
        {children}
      </main>
    </div>
  )
}
