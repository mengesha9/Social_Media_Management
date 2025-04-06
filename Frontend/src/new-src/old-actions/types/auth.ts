export type profileSteps =
  | "profileCompleted"
  | "buildCompleted"
  | "agentDeployed"
  | "viewedAnalytics"

export type ProfileCompletion = Record<profileSteps, boolean>
