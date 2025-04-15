import { getUserInfo } from "@/fetches/user/getUserInfo"
import DashboardNavClient from "./dashboard-nav-client"
import { redirect } from "next/navigation"
import Logo from "@/components/interface/logo"
import DashboardNavUserClient from "./dashboard-nav-user-client"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"

// rlly like pinching ms, but wanna maximize ssred html bc this is on all pages

export default async function DashboardNav() {
  return (
    <div className="bg-card-background flex h-[calc(100vh_-_16px)] flex-col rounded-md border p-2">
      <div className="flex flex-1 flex-col gap-4">
        <Link
          href="/"
          className="text-muted-foreground hover:text-foreground flex w-fit flex-row items-center gap-2 p-2 transition-colors duration-100"
        >
          <SquibIcon className="w-25" />
        </Link>
        <DashboardNavClient />
      </div>
      <div className="flex flex-col gap-4">
        <DashboardNavUser />
      </div>
    </div>
  )
}

const DashboardNavUser = async () => {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    redirect("/accounts/sign-in")
  }
  return <DashboardNavUserClient user={data} />
}

export const DashboardNavSkeleton = () => {
  return <div>DashboardNavSkeleton</div>
}
