"use server"
import { db } from "@/db"
import { usersTable, users as authUsers } from "@/db/schema/user/user-schema"
import { eq } from "drizzle-orm"

export const deleteUser = async (id: string) => {    
    try {
        // Delete the user's data from the users table
        await db
            .delete(usersTable)
            .where(eq(usersTable.id, id))

        // Delete the user's data from the auth.users table
        await db
            .delete(authUsers)
            .where(eq(authUsers.id, id))
        
        return { success: true }
    } catch (error) {
        console.error("Error deleting user:", error)
        throw new Error(`Failed to delete user data: ${error instanceof Error ? error.message : String(error)}`)
    }
}