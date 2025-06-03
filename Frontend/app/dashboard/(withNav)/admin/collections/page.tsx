import PageHeader from "@/components/interface/page-header"
import { Separator } from "@/components/ui/separator"
import { CollectionProvider } from "@/context/admin/collection-provider"
import CollectionContent from "@/features/admin/collections/collection-content"
import CollectionNavigation from "@/features/admin/collections/collection-navigation"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"

export default async function AdminCollectionsPage() {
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
    <CollectionProvider>
      <div className="relative flex min-h-screen flex-col">
        <PageHeader>Squib Collections</PageHeader>
        <div className="flex flex-col gap-6">
          <CollectionNavigation />
          <Separator />
          <CollectionContent />
        </div>
      </div>
    </CollectionProvider>
  )
}
