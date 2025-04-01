"use server"

import { ProfileCompletion } from "../types/auth"
import { getDefaultProfileCompletion } from "./helpers/auth"
import { handleActionError } from "./utils/handle-error"
  
export const resendVerificationEmail = async (): Promise<boolean> => {
  try {
    console.log("resending verification email")
    return true
  } catch (error) {
    console.error("Error resending verification email:", error)
    return false
  }
}

export const getIsVerified = async (): Promise<boolean> => {
  try {
    console.log("getting is verified")
    return false
  } catch (error) {
    console.error("Error checking verification status:", error)
    return false
  }
}

export const getProfileCompletion = async (): Promise<ProfileCompletion> => {
  try {
    console.log("getting profile completion")
    // Here you would normally fetch the profile completion status from your database
    // For now, we're returning a mock result
    return {
      profileCompleted: true,
      buildCompleted: true,
      agentDeployed: false,
      viewedAnalytics: false,
    }
  } catch (error) {
    const defaultProfile = await getDefaultProfileCompletion()
    return handleActionError(error, defaultProfile)
  }
}
