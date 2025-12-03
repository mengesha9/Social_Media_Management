import { crmContactsTable, db, usersTable } from "@squib/db"
import { sql } from "drizzle-orm"
import "server-only"

export async function getAllUsers() {
  try {
    const users = await db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        email: usersTable.email,
      })
      .from(usersTable)
      .orderBy(usersTable.fullName)

    return {
      data: users,
      error: null,
    }
  } catch (error) {
    console.error("Failed to fetch users:", error)
    return {
      data: null,
      error: "Failed to fetch users",
    }
  }
}

export async function getAllUsersAndContacts() {
  try {
    // Get users from users table
    const users = await db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        email: usersTable.email,
        type: sql<string>`'user'`.as("type"),
      })
      .from(usersTable)

    // Get contacts from crm_contacts table
    const contacts = await db
      .select({
        id: crmContactsTable.id,
        fullName:
          sql<string>`CONCAT(COALESCE(${crmContactsTable.firstName}, ''), ' ', COALESCE(${crmContactsTable.lastName}, ''))`.as(
            "fullName",
          ),
        email: crmContactsTable.email,
        type: sql<string>`'contact'`.as("type"),
      })
      .from(crmContactsTable)
      .where(sql`${crmContactsTable.email} IS NOT NULL AND ${crmContactsTable.email} != ''`)

    // Combine users and contacts, then sort by fullName
    const combined = [...users, ...contacts].sort((a, b) =>
      a.fullName.toLowerCase().localeCompare(b.fullName.toLowerCase()),
    )

    return {
      data: combined,
      error: null,
    }
  } catch (error) {
    console.error("Failed to fetch users and contacts:", error)
    return {
      data: null,
      error: "Failed to fetch users and contacts",
    }
  }
}
