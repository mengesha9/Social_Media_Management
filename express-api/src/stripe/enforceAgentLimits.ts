import { db, eq, usersTable, agentsTable, and } from "@squib/db"
import { Request, Response } from "express"
import fetch from "node-fetch"
import { stopAllRunningAgents } from "./utils/handleExcessAgents"
import logger from "@squib/logger"
import { getAgentIdsToStopForSubscriptionCancellation, getConcurrentAgentLimit } from "../flowglad"

/**
 * Enforces agent limits based on user plans
 * This should be called periodically by the scheduler to catch any missed webhooks
 * or race conditions
 */
export default async function enforceAgentLimits(_req: Request, res: Response) {
  try {
    logger.info("[enforceAgentLimits] Starting periodic agent limit enforcement check")

    // Find all users with concurrentAgentLimit = 0 (free users or expired plans)
    const allUsers = await db.query.usersTable.findMany()
    const userIdToUserObjMap = new Map<string, typeof usersTable.$inferSelect>()
    for (const user of allUsers) {
      userIdToUserObjMap.set(user.id, user)
    }

    const userConcurrentAgentLimitMap = new Map<string, number>()
    let usersWithNoRunningAllowed: (typeof usersTable.$inferSelect)[] = []

    if (process.env.USE_FLOWGLAD === "true") {
      for (const user of allUsers) {
        const result = await getConcurrentAgentLimit(user.id)
        if (!result.ok) {
          // TODO: better handling for previous customers not on Flowglad
          continue
        }
        const concurrentAgentLimit = result.data
        userConcurrentAgentLimitMap.set(user.id, concurrentAgentLimit)
      }

      for (const [userId, concurrentAgentLimit] of userConcurrentAgentLimitMap.entries()) {
        if (concurrentAgentLimit === 0) {
          const user = userIdToUserObjMap.get(userId)
          if (user) {
            usersWithNoRunningAllowed.push(user)
          }
        }
      }
    } else {
      usersWithNoRunningAllowed = await db.query.usersTable.findMany({
        where: eq(usersTable.concurrentAgentLimit, 0),
      })
    }

    logger.info(
      `[enforceAgentLimits] Found ${usersWithNoRunningAllowed.length} users with concurrentAgentLimit = 0`,
    )

    const results = []
    for (const user of usersWithNoRunningAllowed) {
      try {
        // Check if this user has any running agents
        const runningAgents = await db.query.agentsTable.findMany({
          where: and(eq(agentsTable.userId, user.id), eq(agentsTable.status, "running")),
        })

        if (runningAgents.length > 0) {
          logger.warn(
            `[enforceAgentLimits] User ${user.id} (${user.email}) has ${runningAgents.length} running agents but concurrentAgentLimit is 0`,
          )

          // Stop all running agents for this user
          const stopResult = await stopAllRunningAgents(
            user.id,
            `Plan enforcement - ${user.plan === "free" ? "Free plan" : "Expired plan"} does not allow running agents`,
          )

          results.push({
            userId: user.id,
            email: user.email,
            plan: user.plan,
            stoppedAgents: stopResult.stoppedCount,
            success: true,
            message: `Stopped ${stopResult.stoppedCount} agents`,
          })

          logger.info(
            `[enforceAgentLimits] Successfully stopped ${stopResult.stoppedCount} agents for user ${user.id}`,
          )
        }
      } catch (userError) {
        logger.error(`[enforceAgentLimits] Error processing user ${user.id}:`, userError)
        const errorMessage = userError instanceof Error ? userError.message : String(userError)
        results.push({
          userId: user.id,
          email: user.email,
          plan: user.plan,
          error: errorMessage,
          success: false,
        })
      }
    }

    // Also check for users on paid plans whose agents exceed their concurrent limit
    const paidUsers = await db.query.usersTable.findMany({
      where: and(
        eq(usersTable.plan, "standard"),
        // Standard users have concurrentAgentLimit = 1
      ),
    })

    for (const user of paidUsers) {
      try {
        const runningAgents = await db.query.agentsTable.findMany({
          where: and(eq(agentsTable.userId, user.id), eq(agentsTable.status, "running")),
        })

        // If user has more running agents than their limit allows
        let userConcurrentAgentLimit: number = 0
        if (process.env.USE_FLOWGLAD === "true") {
          const result = userConcurrentAgentLimitMap.get(user.id)
          if (!result) {
            // TODO: better handling for previous customers not on Flowglad
            continue
          }
          userConcurrentAgentLimit = result
        } else {
          userConcurrentAgentLimit = user.concurrentAgentLimit
        }
        if (runningAgents.length > userConcurrentAgentLimit) {
          logger.warn(
            `[enforceAgentLimits] User ${user.id} has ${runningAgents.length} running agents but limit is ${userConcurrentAgentLimit}`,
          )

          // Stop the excess agents (keep the oldest ones running)
          // TODO: for agency plan, only stop if multiple agents are running on the same platform
          // prioritizes stopping those that are in canceled subscriptions
          // then stops the oldest agents until no difference between running agents and concurrent limit
          const agentsToStop = []
          let agentsInCanceledSubscriptions: typeof runningAgents = []
          if (process.env.USE_FLOWGLAD === "true") {
            const result = await getAgentIdsToStopForSubscriptionCancellation(user.id)
            if (!result.ok) {
              // TODO: better handling for previous customers not on Flowglad
              continue
            }
            agentsInCanceledSubscriptions = runningAgents.filter((agent) =>
              result.data.includes(agent.id),
            )
            agentsToStop.push(...agentsInCanceledSubscriptions)
          }
          const additionalAgentsToStop = runningAgents
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, runningAgents.length - userConcurrentAgentLimit - agentsToStop.length)
          agentsToStop.push(...additionalAgentsToStop)

          for (const agent of agentsToStop) {
            // Stop agent in Sigma engine
            const sigmaUrl = process.env.SIGMA_URL
            const sigmaSecret = process.env.SIGMA_SECRET

            if (sigmaUrl && sigmaSecret) {
              try {
                const response = await fetch(`${sigmaUrl}/agents/stop/${agent.id}`, {
                  method: "POST",
                  headers: {
                    "X-Sigma-Secret": sigmaSecret,
                    "Content-Type": "application/json",
                  },
                })

                if (!response.ok) {
                  logger.error(
                    `[enforceAgentLimits] Failed to stop agent ${agent.id} in Sigma engine`,
                  )
                }
              } catch (error) {
                logger.error(
                  `[enforceAgentLimits] Error stopping agent ${agent.id} in Sigma:`,
                  error,
                )
              }
            }

            // Update database
            await db
              .update(agentsTable)
              .set({
                status: "stopped",
                statusReason: agentsInCanceledSubscriptions.some((a) => a.id === agent.id)
                  ? "Subscription canceled"
                  : `Exceeded concurrent agent limit (max: ${user.concurrentAgentLimit})`,
                lastActivity: new Date(),
              })
              .where(eq(agentsTable.id, agent.id))
          }

          results.push({
            userId: user.id,
            email: user.email,
            plan: user.plan,
            stoppedAgents: agentsToStop.length,
            success: true,
            message: `Stopped ${agentsToStop.length} excess agents`,
          })
        }
      } catch (userError) {
        logger.error(`[enforceAgentLimits] Error processing paid user ${user.id}:`, userError)
      }
    }

    const totalStopped = results.reduce((sum, r) => sum + (r.stoppedAgents || 0), 0)

    logger.info(
      `[enforceAgentLimits] Enforcement check complete. Total agents stopped: ${totalStopped}`,
    )

    return res.status(200).json({
      success: true,
      processedUsers: results.length,
      totalAgentsStopped: totalStopped,
      results: results,
    })
  } catch (error) {
    logger.error("[enforceAgentLimits] Error enforcing agent limits:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to enforce agent limits",
    })
  }
}
