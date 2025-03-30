import BuildButton from "@/components/new-dashboard/agents/build-button"
import EmailValidation from "@/components/new-dashboard/email/email-validation"
import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { getIsVerified, getProfileCompletion } from "@/new-src/actions/auth"

export default async function OverviewPage() {
  const isVerified = await getIsVerified()
  const profileCompletion = await getProfileCompletion()

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Welcome to Squib, Donald" />
        {!isVerified && <EmailValidation />}
      </LayoutContentMain>
      <LayoutContentSidebar>
        <BuildButton />
        <ProfileOnboarding profileCompletion={profileCompletion} />
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
