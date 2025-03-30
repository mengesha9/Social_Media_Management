import EmailValidation from "@/components/new-dashboard/email/email-validation"
import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"

export default function OverviewPage() {
  const isVerified = false

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Welcome to Squib, Donald" />
        {!isVerified && <EmailValidation />}
      </LayoutContentMain>
      <LayoutContentSidebar>Sidebar</LayoutContentSidebar>
    </LayoutContent>
  )
}
