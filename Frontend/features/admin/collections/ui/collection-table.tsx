import {
    AgentCollectionItem,
    CharacterCollectionItem,
    CollectionSlug,
    CollectionState,
    OnboardingProcessItem,
    UserCollectionItem,
} from "@/context/admin/collection-provider"
import { cn } from "@/utils/ui/utils"
import AgentTableActions from "../actions/agent-table-actions"
import CharacterTableActions from "../actions/character-table-actions"
import ProcessTableActions from "../actions/process-table-actions"
import UserTableActions from "../actions/user-table-actions"

export function CollectionTable({
  collections,
  activeCollection,
}: {
  collections: CollectionState
  activeCollection: CollectionSlug
}) {
  const cellClasses =
    "p-2 px-3 border-r border-b border-gray-200 flex items-center overflow-hidden"
  const innerCellClasses = "flex-1 overflow-hidden truncate"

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
    return (
      <div className="flex flex-col overflow-hidden rounded-md border border-gray-200">
        <div className="grid grid-cols-12 border-b border-gray-200 bg-gray-50">
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>ID</div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>
            Full Name
          </div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>Email</div>
          <div className={cn(cellClasses, "col-span-1 border-b-0")}>Plan</div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>
            Timezone
          </div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>
            Created At
          </div>
          <div className={cn(cellClasses, "col-span-1 justify-end border-b-0")}>
            Actions
          </div>
        </div>
        {userItems?.map((user, index) => {
          const isLast = index === userItems.length - 1

          return (
            <div key={index} className={cn("grid grid-cols-12")}>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{user.id}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{user.fullName}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{user.email}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{user.plan}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{user.timezone}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {user.createdAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1 justify-end",
                  isLast && "border-b-0"
                )}
              >
                <UserTableActions id={user.id} item={user} />
              </div>
            </div>
          )
        })}
      </div>
    )
  } else if (activeCollection === "processing-collection") {
    const onboardingProcessItems = collections["processing-collection"] as
      | OnboardingProcessItem[]
      | null

    return (
      <div className="flex flex-col overflow-hidden rounded-md border border-gray-200">
        <div className="grid grid-cols-12 border-b border-gray-200 bg-gray-50">
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>ID</div>
          <div className={cn(cellClasses, "col-span-1 border-b-0")}>
            User ID
          </div>
          <div className={cn(cellClasses, "col-span-1 border-b-0")}>
            Agent ID
          </div>
          <div className={cn(cellClasses, "col-span-3 border-b-0")}>Step</div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>
            Created At
          </div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>
            Updated At
          </div>
          <div className={cn(cellClasses, "col-span-1 justify-end border-b-0")}>
            Actions
          </div>
        </div>
        {onboardingProcessItems?.map((process, index) => {
          const isLast = index === onboardingProcessItems.length - 1

          return (
            <div key={index} className="grid grid-cols-12">
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{process.id}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{process.userId}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{process.agentId}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-3",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{process.step}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {process.createdAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {process.updatedAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1 justify-end",
                  isLast && "border-b-0"
                )}
              >
                <ProcessTableActions id={process.id} item={process} />
              </div>
            </div>
          )
        })}
      </div>
    )
  } else if (activeCollection === "character-collection") {
    const characterItems = collections["character-collection"] as
      | CharacterCollectionItem[]
      | null

    return (
      <div className="flex flex-col overflow-hidden rounded-md border border-gray-200">
        <div className="grid grid-cols-12 border-b border-gray-200 bg-gray-50">
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>ID</div>
          <div className={cn(cellClasses, "col-span-5 border-b-0")}>
            Biography
          </div>
          <div className={cn(cellClasses, "col-span-4 border-b-0")}>
            System Prompt
          </div>
          <div className={cn(cellClasses, "col-span-1 justify-end border-b-0")}>
            Actions
          </div>
        </div>
        {characterItems?.map((character, index) => {
          const isLast = index === characterItems.length - 1

          return (
            <div key={index} className="grid grid-cols-12">
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{character.id}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-5",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{character.bio}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-4",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{character.systemPrompt}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1 justify-end",
                  isLast && "border-b-0"
                )}
              >
                <CharacterTableActions id={character.id} item={character} />
              </div>
            </div>
          )
        })}
      </div>
    )
  } else if (activeCollection === "agent-collection") {
    const agentItems = collections["agent-collection"] as
      | AgentCollectionItem[]
      | null

    return (
      <div className="flex flex-col overflow-hidden rounded-md border border-gray-200">
        <div className="grid grid-cols-12 border-b border-gray-200 bg-gray-50">
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>ID</div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>
            Character ID
          </div>
          <div className={cn(cellClasses, "col-span-1 border-b-0")}>
            User ID
          </div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>Name</div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>
            Created At
          </div>
          <div className={cn(cellClasses, "col-span-2 border-b-0")}>
            Updated At
          </div>
          <div className={cn(cellClasses, "col-span-1 justify-end border-b-0")}>
            Actions
          </div>
        </div>
        {agentItems?.map((agent, index) => {
          const isLast = index === agentItems.length - 1

          return (
            <div key={index} className="grid grid-cols-12">
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{agent.id}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{agent.characterId}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{agent.userId}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>{agent.name}</div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {agent.createdAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-2",
                  isLast && "border-b-0"
                )}
              >
                <div className={innerCellClasses}>
                  {agent.updatedAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
              <div
                className={cn(
                  cellClasses,
                  "col-span-1 justify-end",
                  isLast && "border-b-0"
                )}
              >
                <AgentTableActions id={agent.id} item={agent} />
              </div>
            </div>
          )
        })}
      </div>
    )
  }
}
