import { AgentCollectionItem } from "@/types/collection"
import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import CurationCharacter from "./curation-character"

export default function CurationContent({
  character,
  agents,
}: {
  character: InferSelectModel<typeof charactersTable>
  agents: AgentCollectionItem[]
}) {
  return <CurationCharacter character={character} agents={agents} />
}
