import checkIsAdmin from "@/fetches/checkIsAdmin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import AdminPanel from "@/features/admin/admin-panel"
import { redirect } from "next/navigation"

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
    <div className="container mx-auto p-6">
      <AdminPanel user={data} />
    </div>
  )
}