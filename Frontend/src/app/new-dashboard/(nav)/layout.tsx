import LayoutPage, {
    LayoutPageContent,
    LayoutPageNavigation,
} from "@/components/new-dashboard/layouts/layout-page"
import MainNavigation from "@/components/new-dashboard/navigation/main/main-navigation"

export default function NewDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <LayoutPage>
      <LayoutPageNavigation>
        <MainNavigation />
      </LayoutPageNavigation>
      <LayoutPageContent>{children}</LayoutPageContent>
    </LayoutPage>
  )
}
