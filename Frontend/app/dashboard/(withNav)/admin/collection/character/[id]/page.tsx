import PageHeader from "@/components/interface/page-header"
import CurationContent from "@/features/admin/curation/curation-content"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchAgentCollection } from "@/mutations/admin/collections/fetchAgentCollection"
import { fetchSheetUser } from "@/mutations/admin/collections/fetchSheetUser"
import { AgentCollectionItem } from "@/types/collection"
import { notFound } from "next/navigation"

const dummyAgents = [
  {
    id: "agt_123456",
    userId: "usr_789012",
    name: "Sales Assistant",
    createdAt: new Date("2024-01-15T10:30:00Z").getTime(),
    updatedAt: new Date("2024-01-20T15:45:00Z").getTime(),
  },
  {
    id: "agt_234567",
    userId: "usr_890123",
    name: "Customer Support Agent",
    createdAt: new Date("2024-01-10T09:15:00Z").getTime(),
    updatedAt: new Date("2024-01-18T11:20:00Z").getTime(),
  },
  {
    id: "agt_345678",
    userId: "usr_901234",
    name: "Marketing Bot",
    createdAt: new Date("2024-01-05T14:20:00Z").getTime(),
    updatedAt: new Date("2024-01-16T16:30:00Z").getTime(),
  },
] as unknown as AgentCollectionItem[]

export default async function CharacterDetailPage({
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
    data.email !== "dclerici77@gmail.com" &&
    data.email !== "admin@heysquib.com"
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

  const { data: agentData } = await fetchAgentCollection()

  const filteredAgents =
    agentData.filter(
      (agent) => agent.userId === characterData.character.userId
    ) || []

  console.log(filteredAgents)

  return (
    <div className="relative flex min-h-screen flex-col">
      <PageHeader>Character Curation</PageHeader>
      <CurationContent
        character={characterData.character}
        agents={dummyAgents}
      />
    </div>
  )
}
