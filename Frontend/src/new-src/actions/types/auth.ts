/**
 * Authentication Types Module
 * 
 * Defines type definitions related to user authentication and profile completion tracking.
 * These types model the user onboarding flow and account verification status.
 */

/**
 * Profile Completion Steps Type
 * 
 * Defines the possible steps in the user onboarding journey as a union type.
 * Used to track which parts of the onboarding process have been completed.
 * 
 * @value "profileCompleted" - User has completed their basic profile information
 * @value "buildCompleted" - User has configured at least one agent
 * @value "agentStarted" - User has successfully deployed at least one agent
 */
export type profileCompletionSteps =
  | "profileCompleted"
  | "buildCompleted"
  | "agentStarted"

/**
 * Profile Completion Status Type
 * 
 * Maps each step in the onboarding process to a boolean completion status.
 * Used to track overall onboarding progress and guide users through the setup flow.
 * 
 * @property {boolean} profileCompleted - Whether the user has completed their profile
 * @property {boolean} buildCompleted - Whether the user has built at least one agent
 * @property {boolean} agentStarted - Whether the user has started/deployed an agent
 */
export type ProfileCompletion = Record<profileCompletionSteps, boolean>
