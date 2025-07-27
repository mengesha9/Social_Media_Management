import "server-only";
import { db, usersTable } from "@squib/db";

export async function getAllUsers() {
  try {
    const users = await db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        email: usersTable.email,
      })
      .from(usersTable)
      .orderBy(usersTable.fullName);

    return {
      data: users,
      error: null,
    };
  } catch (error) {
    console.error("Failed to fetch users:", error);
    return {
      data: null,
      error: "Failed to fetch users",
    };
  }
}