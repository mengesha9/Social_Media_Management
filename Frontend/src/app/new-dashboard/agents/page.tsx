import EmailValidation from "@/components/new-dashboard/email/email-validation"
import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import AgentsController from "@/components/new-dashboard/agents/agents-controller"
import BuildButton from "@/components/new-dashboard/agents/build-button"
import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { getIsVerified, getProfileCompletion } from "@/new-src/actions/auth"

export default async function AgentsPage() {
  const isVerified = await getIsVerified()
  const profileCompletion = await getProfileCompletion()

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Agents" />
        {!isVerified && <EmailValidation />}
        <AgentsController
          background="transparent"
          filter={true}
          filterPlaceholder="Search agents"
        />
      </LayoutContentMain>
      <LayoutContentSidebar>
        <div className="sticky top-2 w-full flex flex-col gap-4">
          <BuildButton />
          <ProfileOnboarding profileCompletion={profileCompletion} />
        </div>
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
