import PageHeader from "@/components/interface/page-header"
import { GenerateProvider } from "@/context/admin/generate-provider"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { User } from "lucide-react"
import { notFound } from "next/navigation"

export default async function AdminCollectionsPage() {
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
        <PageHeader>Squib Collections</PageHeader>
        <div className="grid grid-cols-4 gap-4">
          <div className="flex flex-col gap-4 rounded-md border border-gray-200 p-4">
            <div className="flex w-fit items-center gap-2 rounded-md border border-gray-200 p-2">
              <User />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-medium">User Collection</h3>
              <p className="text-sm text-gray-500">
                A collection of users who have been added to the Squib platform.
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-4 rounded-md border border-gray-200 p-4">
            <div className="flex w-fit items-center gap-2 rounded-md border border-gray-200 p-2">
              <User />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-medium">Curation Collection</h3>
              <p className="text-sm text-gray-500">
                A collection of curations that have been added to the Squib
                platform.
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-4 rounded-md border border-gray-200 p-4">
            <div className="flex w-fit items-center gap-2 rounded-md border border-gray-200 p-2">
              <User />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-medium">Agent Collection</h3>
              <p className="text-sm text-gray-500">
                A collection of agents that have been added to the Squib
                platform.
              </p>
            </div>
          </div>
        </div>
      </div>
    </GenerateProvider>
  )
}
