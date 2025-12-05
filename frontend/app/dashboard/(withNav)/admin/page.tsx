import AdminPanel from "@/features/admin/admin-panel"
import checkIsAdmin from "@/fetches/checkIsAdmin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

export default async function AdminPage() {
  const isAdmin = await checkIsAdmin()

  if (!isAdmin) {
    redirect("/dashboard")
  }

  const { data, error } = await getUserInfo()

  if (error || !data) {
    redirect("/dashboard")
  }

  return (
    <div className="container mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
      <AdminPanel user={data} />
    </div>
  )
}
