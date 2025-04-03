import LayoutPage from "@/components/new-dashboard/layouts/layout-page"

export default function NewDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <LayoutPage>{children}</LayoutPage>
}
