import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"

export default async function AdminPage() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    notFound()
  }

  if (data.email !== "admin@heysquib.com") {
    notFound()
  }

  return <div>AdminPage</div>
}
