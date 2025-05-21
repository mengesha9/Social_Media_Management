"use server"

import { db } from "@squib/db"

export const fetchAllAgents = async () => {
  try {
    const agents = await db.query.agentsTable.findMany()
    return { data: agents, error: null }
  } catch (error) {
    console.error("Error fetching agents:", error)
    return { data: null, error: "Failed to fetch agents" }
  }
}
