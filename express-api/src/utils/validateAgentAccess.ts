import {
  agencyBucketsTable,
  agencyUserRolesTable,
  agentsTable,
  and,
  clientAgentAccessTable,
  db,
  eq,
  usersTable,
} from "@squib/db"

export default async function validateAgentAccess(
  agentId: string,
  userId: string,
  requiredRole: "owner" | "admin" | "member" | "viewer" = "owner",
) {
  const [agent, user] = await Promise.all([
    db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    }),
    db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    }),
  ])
  if (!agent || !user) {
    console.error(
      `Agent or user not found: ${!agentId && "agent not found"} ${!userId && "user not found"}`,
    )
    return false
  }
  if (user.agencyId) {
    // Get user role first (needed for both personal and bucket agents)
    const userRole = await db.query.agencyUserRolesTable.findFirst({
      where: and(
        eq(agencyUserRolesTable.userId, user.id),
        eq(agencyUserRolesTable.agencyId, user.agencyId),
      ),
    })

    console.log(
      `[validateAgentAccess] User ${user.id} (agency: ${user.agencyId}), Agent ${agentId} (bucket: ${agent.agencyBucketId || "none"}, owner: ${agent.userId}), UserRole: ${userRole?.role || "none"}`,
    )

    // If agent is not in an agency bucket, check if user owns it (personal agent)
    if (!agent.agencyBucketId) {
      // User owns the agent - always allow
      if (agent.userId === user.id) {
        console.log(`[validateAgentAccess] User ${user.id} owns personal agent ${agentId}`)
        return true
      }

      // If user is an owner or admin, check if the agent belongs to a user in their agency
      if (
        (userRole?.role === "owner" || userRole?.role === "admin") &&
        agent.userId !== null &&
        agent.userId !== undefined
      ) {
        // Check if the agent's owner is in the same agency
        // Explicit null check ensures TypeScript knows agent.userId is string
        const agentUserId: string = agent.userId
        const agentOwner = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, agentUserId),
        })

        if (agentOwner?.agencyId === user.agencyId) {
          console.log(
            `[validateAgentAccess] ✅ ${userRole.role} ${user.id} granted access to personal agent ${agentId} owned by user ${agent.userId} in agency ${user.agencyId}`,
          )
          return true
        } else {
          console.error(
            `[validateAgentAccess] ❌ ${userRole.role} ${user.id} denied - agent owner ${agent.userId} agency: ${agentOwner?.agencyId || "none"}, user agency: ${user.agencyId}`,
          )
        }
      } else {
        console.error(
          `[validateAgentAccess] ❌ User ${user.id} role: ${userRole?.role || "none"}, does not own agent ${agentId}`,
        )
      }

      console.error(
        `[validateAgentAccess] ❌ Agent ${agentId} does not belong to any agency bucket and user does not own it`,
      )
      return false
    }

    // Agent is in an agency bucket, check agency permissions
    const bucket = await db.query.agencyBucketsTable.findFirst({
      where: eq(agencyBucketsTable.id, agent.agencyBucketId),
      with: {
        users: true,
      },
    })

    if (!bucket) {
      console.error(
        `[validateAgentAccess] Bucket ${agent.agencyBucketId} not found for agent ${agentId}. User: ${user.id}, Agency: ${user.agencyId}`,
      )
      return false
    }

    if (!userRole) {
      console.error(
        `[validateAgentAccess] User ${user.id} does not have a role in agency ${user.agencyId}. Agent: ${agentId}, Bucket: ${agent.agencyBucketId}`,
      )
      return false
    }
    if (bucket.agencyId !== user.agencyId) {
      console.error(
        `[validateAgentAccess] User ${user.id} does not have access to agency bucket ${agent.agencyBucketId} - bucket belongs to agency ${bucket.agencyId}, user belongs to agency ${user.agencyId}`,
      )
      return false
    }
    if (userRole.role === "owner" || userRole.role === "admin") {
      // Owners and admins have access to all agents in their agency
      console.log(
        `[validateAgentAccess] ${userRole.role} ${user.id} granted access to agent ${agentId} in bucket ${agent.agencyBucketId} (agency ${user.agencyId})`,
      )
      return true
    }

    // For members and viewers, check if they're in the bucket
    if (!bucket.users.some((u) => u.userId === user.id)) {
      console.error(
        `[validateAgentAccess] User ${user.id} (role: ${userRole.role}) is not in bucket ${agent.agencyBucketId}. Bucket users: ${bucket.users.map((u) => u.userId).join(", ")}`,
      )
      return false
    }

    // Now check role requirements
    if (requiredRole === "admin" && !["owner", "admin"].includes(userRole.role)) {
      console.error(
        `User ${user.id} does not have access to agent ${agentId} - requires admin role`,
      )
      return false
    }
    if (requiredRole === "member" && !["owner", "admin", "member"].includes(userRole.role)) {
      console.error(
        `User ${user.id} does not have access to agent ${agentId} - requires member role`,
      )
      return false
    }
    if (
      requiredRole === "viewer" &&
      !["owner", "admin", "member", "viewer"].includes(userRole.role)
    ) {
      console.error(
        `User ${user.id} does not have access to agent ${agentId} - requires viewer role`,
      )
      return false
    }
  } else {
    // User is not part of an agency
    // If agent is in an agency bucket, check for client access
    if (agent.agencyBucketId) {
      const clientAccess = await db.query.clientAgentAccessTable.findFirst({
        where: and(
          eq(clientAgentAccessTable.userId, user.id),
          eq(clientAgentAccessTable.agentId, agent.id),
        ),
      })

      if (!clientAccess) {
        console.error(`User ${user.id} does not have client access to agent ${agentId}`)
        return false
      }

      // Client access found - validate based on access type
      // For now, clients only have "read_only" access, so only allow viewer role
      if (requiredRole !== "viewer") {
        console.error(`User ${user.id} has read-only access but required role is ${requiredRole}`)
        return false
      }

      return true
    }

    // Agent is not in an agency bucket, validate direct ownership
    if (agent.userId !== user.id) {
      console.error(`User ${user.id} does not have access to agent ${agentId}`)
      return false
    }
  }
  return true
}
