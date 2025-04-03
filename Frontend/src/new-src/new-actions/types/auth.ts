export type profileCompletionSteps =
  | "profileCompleted"
  | "buildCompleted"
  | "agentStarted"

export type ProfileCompletion = Record<profileCompletionSteps, boolean>
