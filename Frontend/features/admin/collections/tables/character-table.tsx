"use client"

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
          <TableHead width="100px" first>
            ID
          </TableHead>
          <TableHead width="200px">User ID</TableHead>
          <TableHead>Full Name</TableHead>
          <TableHead>Email</TableHead>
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
              <TableCell width="100px" first>
                {character.id}
              </TableCell>
              <TableCell width="200px">{character.userId}</TableCell>
              <TableCell>{character.user?.fullName}</TableCell>
              <TableCell>{character.user?.email}</TableCell>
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
