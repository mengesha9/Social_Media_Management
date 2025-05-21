import { useCollection } from "@/context/admin/collection-provider"

export default function UserSheet() {
  const { userSheet } = useCollection()

  return (
    <div className="p-3">
      <p>{userSheet?.fullName}</p>
      <p>{userSheet?.email}</p>
      <p>{userSheet?.timezone}</p>
      <p>{userSheet?.createdAt.toLocaleDateString()}</p>
      <p>{userSheet?.plan}</p>
    </div>
  )
}
