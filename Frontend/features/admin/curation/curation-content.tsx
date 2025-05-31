import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import CurationCharacter from "./curation-character"

export default function CurationContent({
  character,
}: {
  character: InferSelectModel<typeof charactersTable>
}) {
  return <CurationCharacter character={character} />
}
