import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"

export default function OverviewPage() {
  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Welcome to Squib, Donald" />
      </LayoutContentMain>
      <LayoutContentSidebar>Sidebar</LayoutContentSidebar>
    </LayoutContent>
  )
}
