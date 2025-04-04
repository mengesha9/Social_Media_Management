"use server"

import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { AuthConstants } from "@/new-src/new-actions/constants"
import { AgentHelpers, AuthHelpers } from "@/new-src/new-actions/helpers"
import { AgentTypes, AuthTypes } from "@/new-src/new-actions/types"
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
 * Check if the user's profile is complete
 * @param userId - The user's ID
 * @returns Returns the completion status of the user's profile
 */
export const checkProfileCompletion = async (
  userId: string,
  agents: AgentTypes.AgentSchema[]
): Promise<{
  success: boolean
  error?: string
  data: {
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
    completionStatus: AuthTypes.ProfileCompletion
  }
}> => {
  // Initialize the completion status
  const defaultCompletionStatus: AuthTypes.ProfileCompletion = {
    profileCompleted: false,
    buildCompleted: false,
    agentStarted: false,
  }

  // Check if required parameters are provided
  if (!userId) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
      data: {
        agents: [],
        agentStatus: {},
        completionStatus: defaultCompletionStatus,
      },
    }
  }

  try {
    // Check if the agent is provided
    const isAgentExists = agents
      ? { success: true, data: { agents } }
      : await AgentHelpers.getAgentsByUser(userId) // If not, get the agents from the database

    // Check if the agent exists successfully
    if (isAgentExists && !isAgentExists.success) {
      throw new Error(isAgentExists.error ?? "Failed to check agent existence")
    }

    // Initialize the pending completion status
    const pendingCompletionStatus = defaultCompletionStatus

    // Check if the user's profile is complete
    const isEmailVerified = await AuthHelpers.checkEmailValidation(userId)

    // Check if the email verification status was checked successfully
    if (!isEmailVerified.success || !isEmailVerified.data) {
      throw new Error(
        isEmailVerified.error ?? "Failed to check email validation"
      )
    }

    // Check for the agent status
    const isAgentStatus = await AgentHelpers.getAgentsStatus(
      isAgentExists.data.agents
    )

    // Check if the agent status was retrieved successfully
    if (
      !isAgentStatus.success ||
      !isAgentStatus.data ||
      !isAgentStatus.data.agentStatus
    ) {
      throw new Error(isAgentStatus.error ?? "Failed to get agent status")
    }

    // Initialize the agent deployed status
    let isAgentStarted = false

    // Check if the agent status is empty
    if (Object.keys(isAgentStatus.data.agentStatus).length > 0) {
      // Loops through the agent status and returns true if the agent is deployed
      isAgentStarted = Object.values(isAgentStatus.data.agentStatus).some(
        (status) => status === true
      )
    }

    // Update the completion status (profile completed)
    pendingCompletionStatus.profileCompleted =
      isEmailVerified.data.emailVerified

    // Update the completion status (build completed)
    pendingCompletionStatus.buildCompleted =
      isAgentExists.data.agents.length > 0

    // Update the completion status (agent deployed)
    pendingCompletionStatus.agentStarted = isAgentStarted

    // Return the completion status
    return {
      success: true,
      data: {
        agents: isAgentExists.data.agents,
        agentStatus: isAgentStatus.data.agentStatus,
        completionStatus: pendingCompletionStatus,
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
