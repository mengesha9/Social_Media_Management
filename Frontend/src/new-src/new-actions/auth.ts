"use server"

// Database
import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"

// Actions
import { AuthConstants } from "@/new-src/new-actions/constants"
import { AgentHelpers, AuthHelpers } from "@/new-src/new-actions/helpers"

// Types
import { AgentTypes, AuthTypes } from "@/new-src/new-actions/types"

// Utils
import { randomBytes } from "crypto"
import { eq } from "drizzle-orm"

/**
 * Generate a secure random token
 * @returns A secure random string
 */
const generateSecureToken = (): string => {
  return randomBytes(32).toString("hex")
}

/**
 * Send a verification email to the user
 * @param userId - The user's ID
 * @param email - The user's email
 * @param name - The user's name
 * @param verificationUrl - The verification URL
 * @returns True if the email is sent successfully, false otherwise
 */
export const sendVerificationEmail = async (
  userId: string,
  email: string,
  name: string,
  verificationUrl: string
): Promise<{ success: boolean; error?: string }> => {
  // Check if required parameters are provided
  if (!email || !name || !verificationUrl) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Generate a secure random token
    const secretToken = generateSecureToken()

    // Generate a new verification URL with the secret token
    const newVerificationUrl = await AuthHelpers.generateVerificationUrl(
      userId,
      verificationUrl,
      secretToken
    )

    // Check if the verification URL was generated successfully
    if (
      !newVerificationUrl.success ||
      !newVerificationUrl.data ||
      !newVerificationUrl.data.verificationUrl
    ) {
      throw new Error(
        newVerificationUrl.error ?? "Failed to generate verification URL"
      )
    }

    // Get the email subject and content
    const emailSubject = AuthConstants.VERIFICATION_EMAIL_SUBJECT
    const emailContent = AuthConstants.VERIFICATION_EMAIL_CONTENT(
      name,
      newVerificationUrl.data.verificationUrl
    )

    // Send the verification email
    const response = await AuthHelpers.sendEmail(
      email,
      name,
      emailSubject,
      emailContent
    )

    // Check if the email was sent successfully
    if (!response.success) {
      throw new Error(response.error ?? "Failed to send verification email")
    }

    // Return true if the email is sent successfully
    return { success: true }
  } catch (error) {
    // Log the error
    console.error("Error sending verification email: ", error)

    // Return false if the email fails to send
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to send verification email",
    }
  }
}

/**
 * Validate the email verification
 * @param token - The token
 * @returns True if the email is validated successfully, false otherwise
 */
export const validateEmailVerification = async (
  token: string
): Promise<{ success: boolean; isExpired: boolean; error?: string }> => {
  // Check if required parameters are provided
  if (!token) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      isExpired: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Decode the token
    const decodedToken = atob(token)

    // Split the token into userId, timestamp, and possibly a secret
    const parts = decodedToken.split(":")
    const userId = parts[0]
    const timestamp = parts[1]
    const secretFromToken = parts.length > 2 ? parts[2] : null

    // Get the current timestamp
    const currentTimestamp = Date.now()

    // Convert the timestamp to an integer
    const tokenTimestamp = parseInt(timestamp, 10)

    // Check if the token has expired
    const isExpired = currentTimestamp - tokenTimestamp > 1000 * 60 * 60 * 24 // 24 hours

    // Return false if the token has expired
    if (isExpired) {
      return {
        success: false,
        isExpired: true,
        error: "Token has expired",
      }
    }

    // If there's a secret in the token, verify it against the stored secret
    if (secretFromToken) {
      // Get the user from the database
      const userData = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.id, userId))

      if (!userData || userData.length === 0) {
        return {
          success: false,
          isExpired: false,
          error: "User not found",
        }
      }

      const user = userData[0]

      // Verify the secret token
      if (user.verificationSecret !== secretFromToken) {
        return {
          success: false,
          isExpired: false,
          error: "Invalid verification token",
        }
      }
    }

    // Update the user's email verification status
    const updatedUser = await AuthHelpers.updateUserValidation(userId)

    // Check if the user was updated successfully
    if (!updatedUser.success) {
      throw new Error(updatedUser.error ?? "Failed to update user validation")
    }

    // Return true if the email is validated successfully
    return { success: true, isExpired: false }
  } catch (error) {
    // Log the error
    console.error("Error validating email verification: ", error)

    // Return false if the email fails to validate
    return {
      success: false,
      isExpired: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to validate email verification",
    }
  }
}

/**
 * Options for the checkProfileCompletion function
 * @param options - The options for the check profile completion
 * @param options.userId - The user's ID
 * @param options.emailVerified - Whether the user's email is verified
 * @param options.agents - The user's agents
 */
interface CheckProfileCompletionOptions {
  userId: string
  emailVerified: boolean
  agents?: AgentTypes.AgentSchema[]
}

/**
 * Response for the checkProfileCompletion function
 * @property {boolean} success - Whether the operation was successful
 * @property {string} [error] - Error message if the operation failed
 * @property {object} data - The data returned if the operation was successful
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - The user's profile completion status
 * @property {AgentTypes.AgentSchema[]} data.agents - The user's agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - The user's agent status
 */
interface CheckProfileCompletionResponse {
  success: boolean
  error?: string
  data: {
    completionStatus: AuthTypes.ProfileCompletion
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
  }
}

/**
 * Check if the user's profile is complete
 * @param {CheckProfileCompletionOptions} options - The options for the check profile completion
 * @param {string} options.userId - The user's ID
 * @param {boolean} options.emailVerified - Whether the user's email is verified
 * @param {AgentTypes.AgentSchema[]} [options.agents] - The user's agents
 * @returns {CheckProfileCompletionResponse} The completion status of the user's profile
 * @returns {CheckProfileCompletionResponse.success} - Whether the operation was successful
 * @returns {CheckProfileCompletionResponse.error} - Error message if the operation failed
 * @returns {CheckProfileCompletionResponse.data} - The data returned if the operation was successful
 * @throws {Error} If the user is not found
 * @throws {Error} If the profile completion is not found
 * @throws {Error} If the agents are not found
 * @throws {Error} If the agent status is not found
 */
export const checkProfileCompletion = async ({
  userId,
  emailVerified,
  agents,
}: CheckProfileCompletionOptions): Promise<CheckProfileCompletionResponse> => {
  // Initialize the default completion status
  const defaultCompletionStatus: AuthTypes.ProfileCompletion = {
    profileCompleted: false,
    buildCompleted: false,
    agentStarted: false,
  }

  // Check if required parameters are provided
  if (!emailVerified || !userId) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
      data: {
        completionStatus: defaultCompletionStatus, // Default completion status
        agents: [], // Default agents
        agentStatus: {}, // Default agent status
      },
    }
  }

  try {
    // Initialize the pending completion status
    const pendingCompletionStatus = defaultCompletionStatus

    // Update the completion status (profile completed)
    pendingCompletionStatus.profileCompleted = emailVerified

    // Check if the agent is provided
    const agentsResponse = agents
      ? { success: true, data: { agents } }
      : await AgentHelpers.getAgentsByUser(userId) // If not, get the agents from the database

    // Check if the agent exists successfully
    if (agentsResponse && !agentsResponse.success) {
      throw new Error(agentsResponse.error ?? "Failed to check agent existence")
    }

    // Destructure the agents
    const { agents: agentsArray } = agentsResponse.data

    // Check if the agents array is empty
    const isAgentsArrayEmpty = agentsArray.length === 0

    // Update the completion status (build completed)
    pendingCompletionStatus.buildCompleted = !isAgentsArrayEmpty

    // Check if the agents array is empty
    if (isAgentsArrayEmpty) {
      // Return the completion status with empty agents and agent status
      return {
        success: true,
        data: {
          completionStatus: pendingCompletionStatus,
          agents: [],
          agentStatus: {},
        },
      }
    }

    // Get the agent status
    const isAgentStatus = await AgentHelpers.getAgentsStatus(agentsArray)

    // Check if the agent status was retrieved successfully
    if (!isAgentStatus.success) {
      throw new Error(isAgentStatus.error ?? "Failed to get agent status")
    }

    // Destructure the agent status
    const { agentStatus } = isAgentStatus.data

    // Initialize the agent deployed status boolean
    let isAgentStarted = false

    // Check if the agent status is empty
    if (Object.keys(agentStatus).length > 0) {
      // Loops through the agent status and returns true if the agent is deployed
      isAgentStarted = Object.values(agentStatus).some(
        (status) => status === true
      )
    }

    // Update the completion status (agent started)
    pendingCompletionStatus.agentStarted = isAgentStarted

    // Return the completion status
    return {
      success: true,
      data: {
        completionStatus: pendingCompletionStatus,
        agents: agentsArray,
        agentStatus,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error checking profile completion: ", error)

    // Return false if the profile completion fails to check
    return {
      success: false,
      data: {
        agents: [],
        agentStatus: {},
        completionStatus: defaultCompletionStatus,
      },
      error:
        error instanceof Error
          ? error.message
          : "Failed to check profile completion",
    }
  }
}
