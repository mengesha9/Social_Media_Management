import OrgSettingsClient from "@/features/organization/settings/org-settings-client"
import getOrganizationMembers from "@/fetches/organization/getOrganizationSettings"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export default async function page() {
  const [{ data: userInfo, error: userInfoError }, { data, error }] = await Promise.all([
    getUserInfo({ withAgencyRole: true }),
    getOrganizationMembers(),
  ])
  if (error || !data) {
    return <div>Error fetching members</div>
  }
  if (userInfoError || !userInfo) {
    return <div>Error fetching user info</div>
  }

  const currentUserRole = userInfo.agencyRole?.role ?? "member"

  return (
    <OrgSettingsClient initialSettings={data} user={userInfo} currentUserRole={currentUserRole} />
  )
}
