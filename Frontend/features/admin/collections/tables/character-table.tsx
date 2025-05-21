import { CharacterCollectionItem } from "@/context/admin/collection-provider"
import { cn } from "@/utils/ui/utils"
import CharacterTableActions from "../actions/character-table-actions"

export function CharacterTable({
  characterItems,
}: {
  characterItems: CharacterCollectionItem[]
}) {
  const cellClasses =
    "p-2 px-3 border-r border-b border-gray-200 flex items-center overflow-hidden"
  const innerCellClasses = "flex-1 overflow-hidden truncate text-sm"
  const headerCellClasses = "text-sm font-medium"

  if (characterItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No characters found
      </div>
    )
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-md border border-gray-200">
      <div className="grid grid-cols-12 border-b border-gray-200 bg-gray-50">
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-2 border-b-0"
          )}
        >
          ID
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-5 border-b-0"
          )}
        >
          Biography
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-4 border-b-0"
          )}
        >
          System Prompt
        </div>
        <div
          className={cn(
            cellClasses,
            headerCellClasses,
            "col-span-1 justify-end border-b-0"
          )}
        >
          Actions
        </div>
      </div>
      {characterItems?.map((character, index) => {
        const isLast = index === characterItems.length - 1

        return (
          <div key={index} className="grid grid-cols-12">
            <div
              className={cn(cellClasses, "col-span-2", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{character.id}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-5", isLast && "border-b-0")}
            >
              <div className={innerCellClasses}>{character.bio}</div>
            </div>
            <div
              className={cn(cellClasses, "col-span-4", isLast && "border-b-0")}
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
}
