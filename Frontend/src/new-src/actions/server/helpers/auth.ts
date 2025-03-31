import { ProfileCompletion, profileSteps } from "../../types/auth"

export const getDefaultProfileCompletion = (): ProfileCompletion => {
  return {
    profileCompleted: false,
    buildCompleted: false,
    agentDeployed: false,
    viewedAnalytics: false,
  }
}

export const updateProfileCompletionStep = (
  currentCompletion: ProfileCompletion,
  step: profileSteps,
  value: boolean
): ProfileCompletion => {
  return {
    ...currentCompletion,
    [step]: value,
  }
}

export const isProfileComplete = (profile: ProfileCompletion): boolean => {
  return Object.values(profile).every(Boolean)
} 