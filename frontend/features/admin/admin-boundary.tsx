import checkIsAdmin from "@/fetches/checkIsAdmin"
import AdminPanelOpener from "./admin-panel-opener"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import AdminPanel from "./admin-panel"

// if you are here tryna find out why you work for squib but can't see the admin panel,
// you have to have an account with the @heysquib.com email and it MUST be verified

export default async function AdminBoundary() {
  const isAdmin = await checkIsAdmin()
  if (isAdmin) {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return null
    }

    return (
      <AdminPanelOpener user={data}>
        <AdminPanel user={data} />
      </AdminPanelOpener>
    )
  } else {
    return null
  }
}
