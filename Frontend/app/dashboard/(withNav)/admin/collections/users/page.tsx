import PageHeader from "@/components/interface/page-header"
import { GenerateProvider } from "@/context/admin/generate-provider"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"

export default async function UsersCollectionsPage() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    notFound()
  }

  if (data.email !== "dj@heysquib.com") {
    notFound()
  }

  return (
    <GenerateProvider>
      <div className="relative flex min-h-screen flex-col">
        <PageHeader>Users Collections</PageHeader>
        <p>Users Collections</p>
      </div>
    </GenerateProvider>
  )
}
