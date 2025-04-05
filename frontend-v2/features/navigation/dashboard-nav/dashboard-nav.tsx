import { getUserInfo } from "@/fetches/user/getUserInfo"
import DashboardNavClient from "./dashboard-nav-client"
import { redirect } from "next/navigation"
import Logo from "@/components/interface/logo"
import DashboardNavUserClient from "./dashboard-nav-user"

// rlly like pinching ms, but wanna maximize ssred html bc this is on all pages

export default async function DashboardNav() {
  return (
    <div className="bg-background sticky top-2 flex h-[calc(100vh_-_16px)] flex-col rounded-md border p-2">
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex flex-row items-center gap-2 p-2">
          <Logo href="/" size="default" />
        </div>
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
