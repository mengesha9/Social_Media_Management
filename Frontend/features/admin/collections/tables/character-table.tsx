import { useCollection } from '@/context/admin/collection-provider';
import CharacterTableActions from '../actions/character-table-actions';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

export function CharacterTable() {
  const { collectionData } = useCollection();
  const characterItems = collectionData.data['character-collection'] || [];

  if (characterItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No characters found
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead width="10%" first>
            ID
          </TableHead>
          <TableHead>Biography</TableHead>
          <TableHead>System Prompt</TableHead>
          <TableHead width="100px" last className="justify-center">
            Actions
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {characterItems?.map((character, index) => {
          return (
            <TableRow key={index}>
              <TableCell width="10%" first>
                {character.id}
              </TableCell>
              <TableCell>{character.bio}</TableCell>
              <TableCell>{character.systemPrompt}</TableCell>
              <TableCell width="100px" last className="justify-center">
                <CharacterTableActions item={character} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
