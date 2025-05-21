"use server"

import { db } from "@squib/db"

export const fetchAllUsers = async () => {
  try {
    const users = await db.query.usersTable.findMany()
    return { data: users, error: null }
  } catch (error) {
    console.error("Error fetching users:", error)
    return { data: null, error: "Failed to fetch users" }
  }
}
