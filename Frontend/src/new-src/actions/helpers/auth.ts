"use server"

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { usersTable } from "@/new-src/db/schema/user/user-schema";
import { getServerEnvVar } from "@/new-src/utils/env";

/**
 * Response structure for verification URL generation
 * @interface VerificationUrlResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} [data] - Result data when operation succeeds
 * @property {string} data.verificationUrl - Complete verification URL with embedded token
 */
interface VerificationUrlResponse {
  success: boolean;
  error?: string;
  data?: {
    verificationUrl: string;
  };
}

/**
 * Response structure for email operations
 * @interface EmailOperationResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 */
interface EmailOperationResponse {
  success: boolean;
  error?: string;
}

/**
 * Response structure for user validation operations
 * @interface UserValidationResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 */
interface UserValidationResponse {
  success: boolean;
  error?: string;
}

/**
 * Generates a verification URL with an embedded secure token
 * Used for email verification and secure operations
 * 
 * @param {string} userId - User's unique identifier
 * @param {string} verificationUrl - Base URL for verification
 * @param {string} [secretToken] - Optional secure token for additional validation
 * @returns {Promise<VerificationUrlResponse>} Generated verification URL with token
 */
export const generateVerificationUrl = async (
  userId: string,
  verificationUrl: string,
  secretToken?: string
): Promise<VerificationUrlResponse> => {
  // Validate required parameters
  if (!userId || !verificationUrl) {
    console.error("Missing user ID or verification URL");
    return {
      success: false,
      error: "User ID and verification URL are required",
    };
  }

  try {
    // Create token data with userId, timestamp, and optional secret
    const tokenData = secretToken
      ? `${userId}:${Date.now()}:${secretToken}`
      : `${userId}:${Date.now()}`;

    // Encode token in base64
    const newToken = btoa(tokenData);

    // If a secret token is provided, store it in the database for later verification
    if (secretToken) {
      await db
        .update(usersTable)
        .set({ verificationSecret: secretToken })
        .where(eq(usersTable.id, userId));
    }

    return {
      success: true,
      data: {
        verificationUrl: `${verificationUrl}?token=${newToken}`,
      },
    };
  } catch (error) {
    console.error("Error generating verification URL:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to generate verification URL",
    };
  }
};

/**
 * Sends an email using the SendGrid API
 * Used for verification emails and notifications
 * 
 * @param {string} email - Recipient's email address
 * @param {string} name - Recipient's name
 * @param {string} subject - Email subject line
 * @param {string} content - HTML content of the email
 * @returns {Promise<EmailOperationResponse>} Email sending result
 */
export const sendEmail = async (
  email: string,
  name: string,
  subject: string,
  content: string
): Promise<EmailOperationResponse> => {
  // Validate required parameters
  if (!email || !name || !subject || !content) {
    console.error("Missing email parameters");
    return {
      success: false,
      error: "Email, name, subject, and content are all required",
    };
  }

  // Validate SendGrid API key
  const SENDGRID_API_KEY = await getServerEnvVar("SENDGRID_API_KEY");
  if (!SENDGRID_API_KEY) {
    console.error("Missing SendGrid API key");
    return {
      success: false,
      error: "SendGrid API key is not configured",
    };
  }

  try {
    // Configure SendGrid payload
    const payload = {
      personalizations: [
        {
          to: [{ email, name }],
          subject: subject,
        },
      ],
      from: {
        email: "matt@heysquib.com",
        name: "Squib AI Agents",
      },
      content: [
        {
          type: "text/html",
          value: content,
        },
      ],
    };

    // Send request to SendGrid API
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const responseText = await response.text();
      throw new Error(`SendGrid API error (${response.status}): ${responseText}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Error sending email:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send email",
    };
  }
};

/**
 * Updates a user's email verification status
 * Used after a successful verification token validation
 * 
 * @param {string} userId - User's unique identifier
 * @returns {Promise<UserValidationResponse>} Verification status update result
 */
export const updateUserValidation = async (
  userId: string
): Promise<UserValidationResponse> => {
  // Validate required parameters
  if (!userId) {
    console.error("Missing user ID for validation update");
    return {
      success: false,
      error: "User ID is required",
    };
  }

  try {
    // Update user record to mark email as verified
    const updateResult = await db
      .update(usersTable)
      .set({ emailVerified: true })
      .where(eq(usersTable.id, userId));

    // Check if update was successful
    if (!updateResult) {
      throw new Error("User not found or update failed");
    }

    return { success: true };
  } catch (error) {
    console.error("Error updating user validation status:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to update user validation status",
    };
  }
};

