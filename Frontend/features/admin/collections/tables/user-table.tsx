import { useCollection } from "@/context/admin/collection-provider"
import UserTableActions from "../actions/user-table-actions"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table"

export function UserTable() {
  const { collectionData } = useCollection()
  const userItems = collectionData.data["user-collection"] || []

  if (userItems.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-md border border-gray-200 p-2 px-3">
        No users found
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
          <TableHead>Full Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Plan</TableHead>
          <TableHead>Timezone</TableHead>
          <TableHead>Created At</TableHead>
          <TableHead width="100px" last className="justify-center">
            Actions
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {userItems?.map((user, index) => {
          const isLastRow = index === userItems.length - 1

          return (
            <TableRow key={index}>
              <TableCell lastRow={isLastRow} width="100px" first>
                {user.id}
              </TableCell>
              <TableCell>{user.fullName}</TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>{user.plan}</TableCell>
              <TableCell>{user.timezone}</TableCell>
              <TableCell>
                {user.createdAt.toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </TableCell>
              <TableCell
                last
                lastRow={isLastRow}
                width="100px"
                className="justify-center"
              >
                <UserTableActions item={user} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
