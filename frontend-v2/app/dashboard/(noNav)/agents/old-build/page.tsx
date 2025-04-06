import AgentBuildInitServer from "@/context/build/agent-build-init-server"
import { BuildFormRender } from "@/features/build/build-form-render"
import React from "react"

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{ id: string }>
}) {
  const { id } = await searchParams
  return (
    <AgentBuildInitServer id={id}>
      <BuildFormRender />
    </AgentBuildInitServer>
  )
}
