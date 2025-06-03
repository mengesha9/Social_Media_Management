import PageHeader from "@/components/interface/page-header"
import { GenerateProvider } from "@/context/admin/generate-provider"
import AdminGenerateContext from "@/features/admin/generate/admin-generate-content"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"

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

  return (
    <GenerateProvider>
      <div className="relative flex min-h-screen flex-col">
        <PageHeader>Admin Dashboard</PageHeader>
        <AdminGenerateContext />
      </div>
    </GenerateProvider>
  )
}
