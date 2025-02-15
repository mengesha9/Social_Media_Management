import React from "react"
import getUserAgents from "@/lib/database/user/getUserAgents"
import AgentFeedClient from "./agent-feed-client"

const AgentFeed = async () => {
  const agents = await getUserAgents()

  return (
    <>
      <AgentFeedClient agents={agents} />

    </>
  )
}

export default AgentFeed
