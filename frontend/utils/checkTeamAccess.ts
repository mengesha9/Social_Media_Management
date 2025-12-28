"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { UserInfo } from "@/types/user"

export type AgencyUserRole = "owner" | "admin" | "member" | "viewer"

export async function canManageTeam(
  user?: UserInfo<{ withAgencyRole: true }> | null,
): Promise<boolean> {
  if (!user) {
    const { data: userData } = await getUserInfo({ withAgencyRole: true })
    if (!userData) {
      return false
    }
    const role = userData.agencyRole?.role
    return role === "owner" || role === "admin"
  }

  const role = user.agencyRole?.role
  return role === "owner" || role === "admin"
}

export async function getUserRole(
  user?: UserInfo<{ withAgencyRole: true }> | null,
): Promise<AgencyUserRole | null> {
  if (!user) {
    const { data: userData } = await getUserInfo({ withAgencyRole: true })
    if (!userData) {
      return null
    }
    return (userData.agencyRole?.role as AgencyUserRole) || null
  }

  return (user.agencyRole?.role as AgencyUserRole) || null
}

export async function hasAgencyAccess(user?: UserInfo | null): Promise<boolean> {
  if (!user) {
    const { data: userData } = await getUserInfo({ withAgencyRole: true })
    return !!userData?.agencyId
  }

  return !!user.agencyId
}
