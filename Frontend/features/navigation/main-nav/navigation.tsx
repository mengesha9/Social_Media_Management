import Logo from "@/components/interface/logo/logo"
import { Separator } from "@/components/ui/separator"
import NavigationLinks from "@/features/navigation/main-nav/navigation-links"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { redirect } from "next/navigation"
import { NavigationProfileContent } from "./navigation-profile-content"

export default function Navigation() {
  return (
    <div className="sticky top-2 flex h-[calc(100vh_-_16px)] flex-col justify-between rounded-md border bg-background p-2 pt-4">
      <div className="flex flex-col gap-4">
        <Logo size="default" className="px-[4px]" href="/dashboard/overview" />
        <div className="flex flex-col gap-4">
          <NavigationLinks section="main" />
          <Separator />
          <NavigationLinks section="additional" />
        </div>
      </div>
      <NavigationProfile />
    </div>
  )
}

const NavigationProfile = async () => {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    redirect("/accounts/sign-in")
  }

  return <NavigationProfileContent user={data} />
}
