import {
  AgentCollectionItem,
  CharacterCollectionItem,
  CollectionSlug,
  CollectionState,
  ProcessCollectionItem,
  UserCollectionItem,
} from "@/context/admin/collection-provider"
import CreateProcess from "../actions/create-process"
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
    console.log("No collection", activeCollection)
    console.log("collections", collections)

    return <div>No collection</div>
  }

  let content = null

  if (activeCollection === "user-collection") {
    const userItems = collections["user-collection"] as
      | UserCollectionItem[]
      | null

    content = <UserTable userItems={userItems || []} />
  } else if (activeCollection === "process-collection") {
    const processItems = collections["process-collection"] as
      | ProcessCollectionItem[]
      | null

    content = <ProcessTable processItems={processItems || []} />
  } else if (activeCollection === "character-collection") {
    const characterItems = collections["character-collection"] as
      | CharacterCollectionItem[]
      | null

    content = <CharacterTable characterItems={characterItems || []} />
  } else if (activeCollection === "agent-collection") {
    const agentItems = collections["agent-collection"] as
      | AgentCollectionItem[]
      | null

    content = <AgentTable agentItems={agentItems || []} />
  }

  let header = null

  if (activeCollection === "user-collection") {
    header = (
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">User Collection</h2>
          <p className="text-sm text-gray-500">
            This collection contains all the users who have registered for the
            platform.
          </p>
        </div>
      </div>
    )
  } else if (activeCollection === "process-collection") {
    header = (
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">Processing Collection</h2>
          <p className="text-sm text-gray-500">
            This collection contains all the processing steps for the users.
          </p>
        </div>
        <CreateProcess />
      </div>
    )
  } else if (activeCollection === "character-collection") {
    header = (
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">Character Collection</h2>
          <p className="text-sm text-gray-500">
            This collection contains all the characters for the platform.
          </p>
        </div>
      </div>
    )
  } else if (activeCollection === "agent-collection") {
    header = (
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">Agent Collection</h2>
          <p className="text-sm text-gray-500">
            This collection contains all the agents for the platform.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {header}
      {content}
    </div>
  )
}
