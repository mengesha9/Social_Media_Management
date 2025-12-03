import DarkModeToggle from "@/features/navigation/dark-mode-toggle"
import DesktopNav from "./desktop-nav"
import MobileNav from "./mobile-nav"
import MobileNavAuth from "./mobile-nav-auth"

export default function LandingNavigation() {
  return (
    <>
      <div className="hidden md:block">
        <DesktopNav />
      </div>
      <div className="md:hidden">
        <MobileNav>
          <>
            <MobileNavAuth />
            <div className="mt-4">
              <DarkModeToggle />
            </div>
          </>
        </MobileNav>
      </div>
    </>
  )
}
