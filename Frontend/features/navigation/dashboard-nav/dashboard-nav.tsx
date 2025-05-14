import { getUserInfo } from "@/fetches/user/getUserInfo"
import DashboardNavUserClient from "./dashboard-nav-user-client"
import { Suspense } from "react"
import { ChevronsUpDown, HelpCircleIcon } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import NavigationLinks from "../main-nav/navigation-links"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import DarkModeToggle from "../dark-mode-toggle"

// rlly like pinching ms, but wanna maximize ssred html bc this is on all pages

export default async function DashboardNav() {
  return (
    <div className="3xl:w-90 sticky top-0 w-52 shrink-0 p-2 lg:w-60 xl:w-72">
      <nav className="dark:bg-card bg-background flex h-[calc(100vh_-_16px)] flex-col justify-between rounded-md border p-2 pt-4">
        <div className="flex flex-col gap-3 lg:gap-4">
          <div className="hidden lg:flex">
            <Link href="/dashboard/overview">
              <SquibIcon className="w-24.5 px-1" isOpen={true} />
            </Link>
          </div>
          <div className="flex lg:hidden">
            <Link href="/dashboard/overview">
              <SquibIcon className="w-12.25 px-1" isOpen={true} />
            </Link>
          </div>
          <div className="flex flex-col gap-3 lg:gap-4">
            <NavigationLinks section="main" />
            <Separator />
            <NavigationLinks section="additional" />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex flex-row gap-2">
            <DarkModeToggle />
            <Link
              className="hover:bg-accent cursor-pointer rounded-md border p-2 transition-colors duration-75"
              href="/dashboard/settings/account"
            >
              <HelpCircleIcon className="h-4 w-4" />
            </Link>
          </div>
          <DashboardNavUser />
        </div>
      </nav>
    </div>
  )
}

// learned that this will prevent render blocking,
// next.js tree checking for async components isnt as good as I thought
// supposedly 16 is gonna fix it
const DashboardNavUser = () => {
  return (
    <Suspense fallback={<DashboardNavSkeleton />}>
      <DashboardNavUserFetch />
    </Suspense>
  )
}

const DashboardNavUserFetch = async () => {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return <DashboardNavSkeleton />
  }
  return <DashboardNavUserClient user={data} />
}

export const DashboardNavSkeleton = () => {
  return (
    <div className="bg-background-elevated mb-4 flex flex-row items-center justify-between rounded-md border p-2">
      <div className="flex flex-row items-center gap-2">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="flex flex-col items-start gap-1">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-3 w-14" />
        </div>
      </div>
      <ChevronsUpDown className="text-muted-foreground mr-2 h-4 w-4" />
    </div>
  )
}
