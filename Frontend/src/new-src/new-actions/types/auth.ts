export type profileCompletionSteps =
  | "profileCompleted"
  | "buildCompleted"
  | "agentDeployed"
  | "viewedAnalytics"

export type ProfileCompletion = Record<profileCompletionSteps, boolean>
