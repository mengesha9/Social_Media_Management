import { db } from "@/db"
import { agentRuntimeSessionsTable } from "@/db/schema/metrics/metrics-schema"
import { usersTable } from "@/db/schema/user/user-schema"
import { eq, lt, gte, and } from "drizzle-orm"

// this returns what is reported to stripe for hourly users,
export const getUserHoursBilled = async (userId: string) => {}

// this reports the hours used by user as what is in db
export const getUserHoursUsed = async (
  userId: string,
  period: "week" | "month" | "year" | "all" = "week"
) => {
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      return { data: 0, error: "User not found" }
    }

    if (!user.stripeSubscriptionId) {
      return { data: 0, error: "User has no stripe subscription id" }
    }

    const startOfPeriod = new Date()
    if (period === "week") {
      startOfPeriod.setDate(startOfPeriod.getDate() - 7)
    } else if (period === "month") {
      startOfPeriod.setDate(startOfPeriod.getDate() - 30)
    } else if (period === "year") {
      startOfPeriod.setDate(startOfPeriod.getDate() - 365)
    } else {
      // if we exist for more than 10 years, we will have to change this
      startOfPeriod.setDate(startOfPeriod.getDate() - 3650)
    }

    const endOfPeriod = new Date()

    const hours = await db.query.agentRuntimeSessionsTable.findMany({
      where: and(
        eq(agentRuntimeSessionsTable.customerId, user.stripeSubscriptionId),
        gte(agentRuntimeSessionsTable.startTime, startOfPeriod),
        lt(agentRuntimeSessionsTable.startTime, endOfPeriod)
      ),
    })

    const totalHours = hours.reduce(
      (acc, curr) => acc + parseFloat(curr.hoursLogged),
      0
    )

    return { data: totalHours, error: null }
  } catch (error) {
    return { data: 0, error: "Error fetching user hours used" }
  }
}
