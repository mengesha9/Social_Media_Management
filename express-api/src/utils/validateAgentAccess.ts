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
    if (!agent.agencyBucketId) {
      console.error(`Agent ${agentId} does not belong to any agency bucket`)
      return false
    }
    const [userRole, bucket] = await Promise.all([
      db.query.agencyUserRolesTable.findFirst({
        where: and(
          eq(agencyUserRolesTable.userId, user.id),
          eq(agencyUserRolesTable.agencyId, user.agencyId),
        ),
      }),
      db.query.agencyBucketsTable.findFirst({
        where: eq(agencyBucketsTable.id, agent.agencyBucketId),
        with: {
          users: true,
        },
      }),
    ])

    if (!userRole || !bucket) {
      console.error(
        `Couldn't find: userRole: ${userRole ? "found" : "not found"} bucket: ${bucket ? "found" : "not found"}`,
      )
      return false
    }
    if (bucket.agencyId !== user.agencyId) {
      console.error(`User ${user.id} does not have access to agency bucket ${agent.agencyBucketId}`)
      return false
    }
    // Check role-based access
    if (userRole.role === "owner" || userRole.role === "admin") {
      // Owners and admins have access to all buckets in their agency
      if (requiredRole === "owner" && userRole.role !== "owner") {
        return false
      }
      if (requiredRole === "admin" && !["owner", "admin"].includes(userRole.role)) {
        return false
      }
      if (requiredRole === "member" && !["owner", "admin", "member"].includes(userRole.role)) {
        return false
      }
      if (
        requiredRole === "viewer" &&
        !["owner", "admin", "member", "viewer"].includes(userRole.role)
      ) {
        return false
      }
      return true
    }

    // For members and viewers, check if they're explicitly in the bucket
    if (requiredRole === "member" && !["owner", "admin", "member"].includes(userRole.role)) {
      console.error(`User ${user.id} does not have access to agent ${agentId}`)
      return false
    }
    if (
      requiredRole === "viewer" &&
      !["owner", "admin", "member", "viewer"].includes(userRole.role)
    ) {
      console.error(`User ${user.id} does not have access to agent ${agentId}`)
      return false
    }
    if (!bucket.users.some((u) => u.userId === user.id)) {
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
