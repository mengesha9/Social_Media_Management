import Logo from "@/components/interface/logo/logo"
import { Separator } from "@/components/ui/separator"
import NavigationLinks from "@/features/navigation/main-nav/navigation-links"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { redirect } from "next/navigation"
import { NavigationProfileContent } from "./navigation-profile-content"

export default function Navigation() {
  return (
    <div className="3xl:w-90 w-52 shrink-0 p-2 lg:w-60 xl:w-72">
      <nav className="bg-background sticky top-2 flex h-[calc(100vh_-_16px)] flex-col justify-between rounded-md border p-2 pt-4">
        <div className="flex flex-col gap-3 lg:gap-4">
          <div className="hidden lg:flex">
            <Logo
              size="default"
              className="px-[4px]"
              href="/dashboard/overview"
            />
          </div>
          <div className="flex lg:hidden">
            <Logo size="sm" className="px-[4px]" href="/dashboard/overview" />
          </div>
          <div className="flex flex-col gap-3 lg:gap-4">
            <NavigationLinks section="main" />
            <Separator />
            <NavigationLinks section="additional" />
          </div>
        </div>
        <NavigationProfile />
      </nav>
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
