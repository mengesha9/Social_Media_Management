import { useCollection } from "@/context/admin/collection-provider"

export default function ProcessSheet() {
  const { processSheet } = useCollection()

  return (
    <div className="p-3">
      <p>{processSheet?.id}</p>
      <p>{processSheet?.userId}</p>
      <p>{processSheet?.agentId}</p>
      <p>{processSheet?.step}</p>
      <p>{processSheet?.createdAt.toLocaleDateString()}</p>
      <p>{processSheet?.updatedAt.toLocaleDateString()}</p>
    </div>
  )
}
