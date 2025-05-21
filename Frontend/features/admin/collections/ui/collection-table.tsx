import {
  AgentCollectionItem,
  CharacterCollectionItem,
  CollectionSlug,
  CollectionState,
  OnboardingProcessItem,
  UserCollectionItem,
} from "@/context/admin/collection-provider"
import { AgentTable } from "../tables/agent-table"
import { CharacterTable } from "../tables/character-table"
import { ProcessTable } from "../tables/process-table"
import { UserTable } from "../tables/user-table"

export function CollectionTable({
  collections,
  activeCollection,
}: {
  collections: CollectionState
  activeCollection: CollectionSlug
}) {
  if (!collections[activeCollection]) {
    return <div>No collection</div>
  }

  if (
    collections[activeCollection].length === 0 ||
    !collections[activeCollection]
  ) {
    return <div>No items in collection</div>
  }

  if (activeCollection === "user-collection") {
    const userItems = collections["user-collection"] as
      | UserCollectionItem[]
      | null

    return <UserTable userItems={userItems || []} />
  } else if (activeCollection === "processing-collection") {
    const onboardingProcessItems = collections["processing-collection"] as
      | OnboardingProcessItem[]
      | null

    return <ProcessTable processItems={onboardingProcessItems || []} />
  } else if (activeCollection === "character-collection") {
    const characterItems = collections["character-collection"] as
      | CharacterCollectionItem[]
      | null

    return <CharacterTable characterItems={characterItems || []} />
  } else if (activeCollection === "agent-collection") {
    const agentItems = collections["agent-collection"] as
      | AgentCollectionItem[]
      | null

    return <AgentTable agentItems={agentItems || []} />
  }
}
