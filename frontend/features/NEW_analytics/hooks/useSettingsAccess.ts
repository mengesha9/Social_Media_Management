import { useAgentAnalytics } from "../analytics-provider"

/**
 * Hook to determine if the current user can edit settings for the current agent.
 *
 * For agency agents (agents with agencyBucketId):
 *   - Only owner/admin roles can edit
 *   - Member/viewer roles can only view
 *
 * For personal agents:
 *   - Owner can always edit (unchanged behavior)
 */
export function useSettingsAccess() {
  const { agentData, user } = useAgentAnalytics()

  const isAgencyAgent = !!agentData.agencyBucketId && !!user.agencyId
  const userRole = user.agencyRole?.role

  // For agency agents: only owner/admin can edit
  // For personal agents: unchanged (owner can edit)
  const canEdit = isAgencyAgent ? userRole === "owner" || userRole === "admin" : true

  return {
    canEdit,
    isAgencyAgent,
    userRole,
    disabledReason: !canEdit ? "Only admins and owners can modify settings" : null,
  }
}
