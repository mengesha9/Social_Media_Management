"use server"

import { AuthConstants } from "@/new-src/new-actions/constants"
import { AgentHelpers, AuthHelpers } from "@/new-src/new-actions/helpers"
import { AuthTypes } from "@/new-src/new-actions/types"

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
    // Generate a new verification URL
    const newVerificationUrl = AuthHelpers.generateVerificationUrl(
      userId,
      verificationUrl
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
 * @param userId - The user's ID
 * @param token - The token
 * @returns True if the email is validated successfully, false otherwise
 */
export const validateEmailVerification = async (
  userId: string,
  token: string
): Promise<{ success: boolean; error?: string }> => {
  // Check if required parameters are provided
  if (!userId || !token) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Decode the token
    const decodedToken = atob(token)

    // Split the token into userId and timestamp
    const [userId, timestamp] = decodedToken.split(":")

    // Get the current timestamp
    const currentTimestamp = Date.now()

    // Convert the timestamp to an integer
    const tokenTimestamp = parseInt(timestamp, 10)

    // Check if the token has expired
    const isExpired = currentTimestamp - tokenTimestamp > 1000 * 60 * 60 * 24 // 24 hours

    // Return false if the token has expired
    if (isExpired) {
      throw new Error("Token has expired")
    }

    // Update the user's email verification status
    const updatedUser = await AuthHelpers.updateUserValidation(userId)

    // Check if the user was updated successfully
    if (!updatedUser.success) {
      throw new Error(updatedUser.error ?? "Failed to update user validation")
    }

    // Return true if the email is validated successfully
    return { success: true }
  } catch (error) {
    // Log the error
    console.error("Error validating email verification: ", error)

    // Return false if the email fails to validate
    return {
      success: false,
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
  userId: string
): Promise<{
  success: boolean
  error?: string
  data: {
    completionStatus: AuthTypes.ProfileCompletion
  }
}> => {
  // Initialize the completion status
  const defaultCompletionStatus: AuthTypes.ProfileCompletion = {
    profileCompleted: false,
    buildCompleted: false,
    agentDeployed: false,
    viewedAnalytics: false,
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
        completionStatus: defaultCompletionStatus,
      },
    }
  }

  try {
    // Check if the user's profile is complete
    const isEmailVerifiedPromise = AuthHelpers.checkEmailValidation(userId)

    // Check if the agent exists
    const isAgentExistsPromise = AgentHelpers.getAgentsByUser(userId)

    // Initialize the pending completion status
    const pendingCompletionStatus = defaultCompletionStatus

    // Promise.all to check the completion status values in parallel
    // TODO: Add the other completion status values to the Promise.all
    const [isEmailVerified, isAgentExists] = await Promise.all([
      isEmailVerifiedPromise,
      isAgentExistsPromise,
    ])

    // Check if the email verification status was checked successfully
    if (
      !isEmailVerified.success ||
      !isEmailVerified.data ||
      !isEmailVerified.data.emailVerified
    ) {
      throw new Error(
        isEmailVerified.error ?? "Failed to check email validation"
      )
    }

    // Check if the agent exists
    if (
      !isAgentExists.success ||
      !isAgentExists.data ||
      !isAgentExists.data.agents
    ) {
      throw new Error(isAgentExists.error ?? "Failed to check agent existence")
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
    let isAgentDeployed = false

    // Check if the agent status is empty
    if (Object.keys(isAgentStatus.data.agentStatus).length > 0) {
      // Loops through the agent status and returns true if the agent is deployed
      isAgentDeployed = Object.values(isAgentStatus.data.agentStatus).some(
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
    pendingCompletionStatus.agentDeployed = isAgentDeployed

    // Update the completion status (viewed analytics)
    pendingCompletionStatus.viewedAnalytics = false

    // Return the completion status
    return {
      success: true,
      data: {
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
        completionStatus: defaultCompletionStatus,
      },
      error:
        error instanceof Error
          ? error.message
          : "Failed to check profile completion",
    }
  }
}
