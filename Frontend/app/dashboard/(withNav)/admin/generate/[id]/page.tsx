import PageHeader from "@/components/interface/page-header"
import CurationContent from "@/features/admin/curation/curation-content"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchSheetUser } from "@/mutations/admin/collections/fetchSheetUser"
import { notFound } from "next/navigation"

export default async function AdminCurationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    notFound()
  }

  if (
    data.email !== "dj@heysquib.com" &&
    data.email !== "dclerici77@gmail.com"
  ) {
    notFound()
  }

  const { id } = await params

  const { data: characterData, error: characterError } = await fetchSheetUser(
    id,
    "character-collection"
  )

  if (characterError || !characterData) {
    notFound()
  }

  return (
    <div className="relative flex min-h-screen flex-col">
      <PageHeader>Character Curation</PageHeader>
      <CurationContent
        character={characterData.character}
        user={characterData.user}
      />
    </div>
  )
}
