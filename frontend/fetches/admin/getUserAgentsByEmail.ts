import "server-only"

import { db, usersTable, eq } from "@squib/db"

export async function getUserAgentsByEmail(email: string) {
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.email, email),
      with: {
        agents: {
          with: {
            character: {
              columns: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    if (!user) {
      return {
        data: null,
        error: null,
        accountExists: false,
      }
    }

    return {
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        stripeCustomerId: user.stripeCustomerId,
        createdAt: user.createdAt,
        plan: user.plan,
        agents: user.agents,
      },
      error: null,
      accountExists: true,
    }
  } catch (error) {
    console.error("Error fetching user agents by email:", error)
    return {
      data: null,
      error: "Failed to fetch user data",
      accountExists: false,
    }
  }
}