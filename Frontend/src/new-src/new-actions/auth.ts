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
 * Generates a cryptographically secure random token
 * Used for email verification and security-sensitive operations
 * 
 * @returns {string} A 64-character hexadecimal token
 */
const generateSecureToken = (): string => {
  return randomBytes(32).toString("hex")
}

/**
 * Response structure for email verification operations
 * @interface EmailOperationResponse
 * @property {boolean} success - Whether the operation completed successfully
 * @property {string} [error] - Error message if the operation failed
 */
interface EmailOperationResponse {
  success: boolean
  error?: string
}

/**
 * Sends an email verification message to a newly registered user
 * Generates a secure verification link with token and expiration logic
 * 
 * @param {string} userId - User's unique identifier
 * @param {string} email - User's email address
 * @param {string} name - User's display name
 * @param {string} verificationUrl - Base URL for verification
 * @returns {Promise<EmailOperationResponse>} Result of the email sending operation
 */
export const sendVerificationEmail = async (
  userId: string,
  email: string,
  name: string,
  verificationUrl: string
): Promise<EmailOperationResponse> => {
  // Validate required parameters
  if (!email || !name || !verificationUrl || !userId) {
    console.error("Missing required parameters for verification email")
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Generate a secure token for this verification attempt
    const secretToken = generateSecureToken()

    // Create a verification URL with embedded token
    const newVerificationUrl = await AuthHelpers.generateVerificationUrl(
      userId,
      verificationUrl,
      secretToken
    )

    // Validate the URL generation result
    if (
      !newVerificationUrl.success ||
      !newVerificationUrl.data ||
      !newVerificationUrl.data.verificationUrl
    ) {
      throw new Error(
        newVerificationUrl.error ?? "Failed to generate verification URL"
      )
    }

    // Prepare email content using templates
    const emailSubject = AuthConstants.VERIFICATION_EMAIL_SUBJECT
    const emailContent = AuthConstants.VERIFICATION_EMAIL_CONTENT(
      name,
      newVerificationUrl.data.verificationUrl
    )

    // Send the formatted email
    const response = await AuthHelpers.sendEmail(
      email,
      name,
      emailSubject,
      emailContent
    )

    // Handle email sending errors
    if (!response.success) {
      throw new Error(response.error ?? "Failed to send verification email")
    }

    return { success: true }
  } catch (error) {
    console.error("Error sending verification email:", error)
    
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
 * Response structure for email validation operations
 * @interface EmailValidationResponse
 * @property {boolean} success - Whether the validation succeeded
 * @property {boolean} isExpired - Whether the token has expired
 * @property {string} [error] - Error message if validation failed
 */
interface EmailValidationResponse {
  success: boolean
  isExpired: boolean
  error?: string
}

/**
 * Validates an email verification token and updates user status
 * Handles token expiration, decoding, and secret verification
 * 
 * @param {string} token - The verification token from the email link
 * @returns {Promise<EmailValidationResponse>} Result of the validation attempt
 */
export const validateEmailVerification = async (
  token: string
): Promise<EmailValidationResponse> => {
  // Validate token existence
  if (!token) {
    console.error("Missing verification token")
    return {
      success: false,
      isExpired: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Decode the base64 token
    const decodedToken = atob(token)

    // Parse token components
    const parts = decodedToken.split(":")
    const userId = parts[0]
    const timestamp = parts[1]
    const secretFromToken = parts.length > 2 ? parts[2] : null

    // Check token expiration
    const currentTimestamp = Date.now()
    const tokenTimestamp = parseInt(timestamp, 10)
    const TOKEN_EXPIRATION_MS = 1000 * 60 * 60 * 24 // 24 hours
    const isExpired = currentTimestamp - tokenTimestamp > TOKEN_EXPIRATION_MS

    // Early return for expired tokens
    if (isExpired) {
      return {
        success: false,
        isExpired: true,
        error: "Token has expired",
      }
    }

    // Verify token secret if provided
    if (secretFromToken) {
      // Retrieve user to verify the token secret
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

      // Verify stored secret matches token secret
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

    if (!updatedUser.success) {
      throw new Error(updatedUser.error ?? "Failed to update user validation")
    }

    return { success: true, isExpired: false }
  } catch (error) {
    console.error("Error validating email verification:", error)
    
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
 * Options for checking user profile completion status
 * @interface CheckProfileCompletionOptions
 * @property {string} userId - User's unique identifier
 * @property {boolean} emailVerified - Whether user's email is verified
 * @property {AgentTypes.AgentSchema[]} [agents] - Optional list of user's agents
 */
interface CheckProfileCompletionOptions {
  userId: string
  emailVerified: boolean
  agents?: AgentTypes.AgentSchema[]
}

/**
 * Response structure for profile completion check
 * @interface CheckProfileCompletionResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message if operation failed
 * @property {object} data - Result data structure
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - User's onboarding progress
 * @property {AgentTypes.AgentSchema[]} data.agents - User's configured agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - Current runtime status of agents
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
 * Analyzes a user's profile to determine their onboarding progress
 * Tracks email verification, agent creation, and agent deployment status
 * 
 * @param {CheckProfileCompletionOptions} options - User context information
 * @returns {Promise<CheckProfileCompletionResponse>} User's current onboarding status
 */
export const checkProfileCompletion = async ({
  userId,
  emailVerified,
  agents,
}: CheckProfileCompletionOptions): Promise<CheckProfileCompletionResponse> => {
  // Initialize default completion status
  const defaultCompletionStatus: AuthTypes.ProfileCompletion = {
    profileCompleted: false,
    buildCompleted: false,
    agentStarted: false,
  }

  // Validate required parameters
  if (!userId) {
    console.error("Missing required user ID for profile completion check")
    return {
      success: false,
      error: "Missing required parameters",
      data: {
        completionStatus: defaultCompletionStatus,
        agents: [],
        agentStatus: {},
      },
    }
  }

  try {
    // Initialize completion status tracking
    const pendingCompletionStatus = {...defaultCompletionStatus}

    // Mark email verification status
    pendingCompletionStatus.profileCompleted = !!emailVerified

    // Get user's agents (use provided or fetch from database)
    const agentsResponse = agents
      ? { success: true, data: { agents } }
      : await AgentHelpers.getAgentsByUser(userId)

    // Validate agent retrieval
    if (!agentsResponse.success) {
      throw new Error(agentsResponse.error ?? "Failed to check agent existence")
    }

    const { agents: agentsArray } = agentsResponse.data
    const hasAgents = agentsArray.length > 0

    // Mark agent creation status
    pendingCompletionStatus.buildCompleted = hasAgents

    // Early return if user has no agents
    if (!hasAgents) {
      return {
        success: true,
        data: {
          completionStatus: pendingCompletionStatus,
          agents: [],
          agentStatus: {},
        },
      }
    }

    // Check deployment status of agents
    const agentStatusResponse = await AgentHelpers.getAgentsStatus(agentsArray)

    if (!agentStatusResponse.success) {
      throw new Error(agentStatusResponse.error ?? "Failed to get agent status")
    }

    const { agentStatus } = agentStatusResponse.data

    // Determine if any agent is deployed
    const isAnyAgentDeployed = Object.values(agentStatus).some(status => status === true)

    // Mark agent deployment status
    pendingCompletionStatus.agentStarted = isAnyAgentDeployed

    return {
      success: true,
      data: {
        completionStatus: pendingCompletionStatus,
        agents: agentsArray,
        agentStatus,
      },
    }
  } catch (error) {
    console.error("Error checking profile completion:", error)
    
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
