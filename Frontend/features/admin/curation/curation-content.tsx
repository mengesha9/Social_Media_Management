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

  return <CurationCharacter character={character} />
}
