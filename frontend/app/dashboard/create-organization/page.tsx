import CreateOrganization from "@/features/create-org/create-organization"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"

export default async function page() {
  const { data: user, error } = await getUserInfo()
  if (error || !user) {
    notFound()
  }
  if (user.agencyId) {
    return <div>You are already a member of an organization</div>
  }

  return <CreateOrganization />
}
