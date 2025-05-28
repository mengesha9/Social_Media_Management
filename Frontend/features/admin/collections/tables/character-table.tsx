import { Checkbox } from "@/components/ui/checkbox"
import { useCollection } from "@/context/admin/collection-provider"
import CharacterTableActions from "../actions/character-table-actions"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table"

export function CharacterTable() {
  const { collectionData } = useCollection()
  const characterItems = collectionData.data["character-collection"] || []

  if (characterItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No characters found
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[42px] flex-none" first>
            <Checkbox disabled />
          </TableHead>
          <TableHead className="max-w-[100px] flex-grow truncate">ID</TableHead>
          <TableHead className="max-w-[200px] flex-grow truncate">
            Name
          </TableHead>
          <TableHead className="max-w-[200px] flex-grow truncate">
            User ID (nullable)
          </TableHead>
          <TableHead width="100px" last className="justify-center">
            Actions
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {characterItems?.map((character, index) => {
          const isLastRow = index === characterItems.length - 1

          return (
            <TableRow key={index}>
              <TableCell
                first
                lastRow={isLastRow}
                className="w-[42px] flex-none"
              >
                <Checkbox disabled />
              </TableCell>
              <TableCell className="max-w-[100px] flex-grow truncate">
                {character.id}
              </TableCell>
              <TableCell className="max-w-[200px] flex-grow truncate">
                {character.name}
              </TableCell>
              <TableCell className="max-w-[200px] flex-grow truncate">
                {character.userId}
              </TableCell>
              <TableCell
                width="100px"
                last
                lastRow={isLastRow}
                className="justify-center"
              >
                <CharacterTableActions item={character} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
