import LayoutPage, {
  LayoutPageContent,
} from "@/components/new-dashboard/layouts/layout-page"

export default function NewDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <LayoutPage>
      <LayoutPageContent className="col-span-12 lg:col-span-12">
        {children}
      </LayoutPageContent>
    </LayoutPage>
  )
}
