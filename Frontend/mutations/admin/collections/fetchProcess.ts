"use server"

import { db } from "@squib/db"

export const fetchAllProcesses = async () => {
  try {
    const process = await db.query.onboardingProcessTable.findMany()
    return { data: process, error: null }
  } catch (error) {
    console.error("Error fetching process:", error)
    return { data: null, error: "Failed to fetch process" }
  }
}
