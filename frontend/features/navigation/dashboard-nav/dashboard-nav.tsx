import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import DashboardNavLinks from "./dashboard-nav-links"

// rlly like pinching ms, but wanna maximize ssred html bc this is on all pages

export default async function DashboardNav() {
  return (
    <div className="3xl:w-72 sticky top-0 w-48 shrink-0 p-2 lg:w-52 xl:w-60">
      <nav className="dark:bg-card bg-background flex h-[calc(100vh_-_16px)] flex-col rounded-lg border border-border/50 p-3 pt-4">
        <Link href="/">
          <SquibIcon className="w-16 px-1 md:w-28" isOpen={true} />
        </Link>
        <DashboardNavLinks />
      </nav>
    </div>
  )
}

