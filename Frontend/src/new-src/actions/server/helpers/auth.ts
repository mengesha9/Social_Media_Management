"use server"

import { ProfileCompletion, profileSteps } from "../../types/auth"

export async function getDefaultProfileCompletion(): Promise<ProfileCompletion> {
  return {
    profileCompleted: false,
    buildCompleted: false,
    agentDeployed: false,
    viewedAnalytics: false,
  }
}

export async function updateProfileCompletionStep(
  currentCompletion: ProfileCompletion,
  step: profileSteps,
  value: boolean
): Promise<ProfileCompletion> {
  return {
    ...currentCompletion,
    [step]: value,
  }
}

export async function isProfileComplete(profile: ProfileCompletion): Promise<boolean> {
  return Object.values(profile).every(Boolean)
} 