import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound, redirect } from "next/navigation"

export default async function AdminPage() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    notFound()
  }

  if (
    data.email !== "dj@heysquib.com" &&
    data.email !== "dclerici77@gmail.com" &&
    data.email !== "skriloff.a@gmail.com" &&
    data.email !== "stacbolt2@gmail.com" &&
    data.email !== "admin@heysquib.com"
  ) {
    notFound()
  }

  redirect("/dashboard/admin/generate")
}
