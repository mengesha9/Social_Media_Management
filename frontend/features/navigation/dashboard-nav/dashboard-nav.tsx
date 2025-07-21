import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import DashboardNavLinks from "./dashboard-nav-links"

// rlly like pinching ms, but wanna maximize ssred html bc this is on all pages

export default async function DashboardNav() {
  return (
    <div className="3xl:w-90 sticky top-0 w-52 shrink-0 p-2 lg:w-60 xl:w-72">
      <nav className="dark:bg-card bg-background flex h-[calc(100vh_-_16px)] flex-col rounded-md border p-2 pt-4">
        <Link href="/">
          <SquibIcon className="w-12.25 px-1 md:w-24.5" isOpen={true} />
        </Link>
        <DashboardNavLinks />
      </nav>
    </div>
  )
}

