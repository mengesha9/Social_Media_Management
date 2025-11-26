import checkIsAdmin from "@/fetches/checkIsAdmin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import AdminPanel from "@/features/admin/admin-panel"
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
    <div className="container mx-auto px-4 sm:px-6 py-4 sm:py-6 max-w-7xl">
      <AdminPanel user={data} />
    </div>
  )
}