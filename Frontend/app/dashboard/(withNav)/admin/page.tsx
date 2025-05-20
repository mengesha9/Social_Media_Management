import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound, redirect } from "next/navigation"

export default async function AdminPage() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    notFound()
  }

  if (data.email !== "dj@heysquib.com") {
    notFound()
  }

  redirect("/dashboard/admin/generate")
}
