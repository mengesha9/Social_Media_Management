import { useCollection } from "@/context/admin/collection-provider"

export default function AgentSheet() {
  const { agentSheet } = useCollection()    

  return (
    <div className="p-3">
      <p>{agentSheet?.id}</p>
      <p>{agentSheet?.name}</p>
      <p>{agentSheet?.userId}</p>
      <p>{agentSheet?.characterId}</p>
      <p>{agentSheet?.clients}</p>
      <p>{agentSheet?.modelProvider}</p>
      <p>{agentSheet?.voiceModel}</p>
      <p>{agentSheet?.createdAt.toLocaleDateString()}</p>
      <p>{agentSheet?.updatedAt.toLocaleDateString()}</p>
    </div>
  )
}
