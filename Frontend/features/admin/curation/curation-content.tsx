import PageHeader from "@/components/interface/page-header"
import { charactersTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import CurationCharacter from "./curation-character"

export default function CurationContent({
  character,
  user,
}: {
  character: InferSelectModel<typeof charactersTable>
  user: InferSelectModel<typeof usersTable>
}) {
  console.log("character: ", character)
  console.log("user: ", user)

  return (
    <div className="relative flex min-h-screen flex-col">
      <PageHeader>Curate Content</PageHeader>
      <CurationCharacter character={character} />
    </div>
  )
}
