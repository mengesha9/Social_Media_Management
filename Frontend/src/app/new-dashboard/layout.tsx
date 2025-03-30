import LayoutsPage, {
    LayoutPageContent,
    LayoutPageNavigation,
} from "@/components/new-dashboard/layouts/layouts-page"
import MainNavigation from "@/components/new-dashboard/navigation/main/main-navigation"

export default function NewDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <LayoutsPage>
      <LayoutPageNavigation>
        <MainNavigation />
      </LayoutPageNavigation>
      <LayoutPageContent>{children}</LayoutPageContent>
    </LayoutsPage>
  )
}
