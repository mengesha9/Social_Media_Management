"use server"

import { ProfileCompletion } from "./types/auth"

export const signOut = async () => {
  console.log("signing out")
  return true
}

export const resendVerificationEmail = async () => {
  console.log("resending verification email")
  return true
}

export const getIsVerified = async () => {
  console.log("getting is verified")
  return false
}

export const getProfileCompletion = async (): Promise<ProfileCompletion> => {
  console.log("getting profile completion")
  return {
    profileCompleted: true,
    buildCompleted: true,
    agentDeployed: false,
    viewedAnalytics: false,
  }
}
