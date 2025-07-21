import { agentUserLogsLevelEnum } from "../shared/enums-schema"

/**
 * Code Legend
 * 1xx - Info logs
 * 2xx - Success logs (maybe never used idk)
 * 3xx - Warning logs
 * 4xx - Action Failure logs
 * 5xx - Agent Failure logs
 * 999 - Catch all error
 */

/**
 * Error Codes
 * 401 - Failed to post
 * 402 - Failed to reply
 * 403 - Failed to quote
 * 404 - Failed to like
 * 405 - Failed to repost
 * 406 - Failed to delete
 * 407 - Failed to edit
 * 408 - Failed to retweet
 * 409 - Failed to approve action
 * 410 - Failed to complete scheduled action
 *
 * 501 - Failed to start
 * 502 - Failed to stop
 * 503 - Failed to restart
 * 504 - Invalid settings configuration
 * 505 - Invalid credentials
 * 506 - Invalid character configuration
 *
 * 999 - Catch all error
 */

export type ErrorCode =
  | 401
  | 402
  | 403
  | 404
  | 405
  | 406
  | 407
  | 408
  | 409
  | 410
  | 429
  | 501
  | 502
  | 503
  | 504
  | 505
  | 506
  | 999

export type AgentUserLog = {
  message: string
  code: ErrorCode
  hasAction: boolean
  data?: { [key: string]: any }
}

export type CredentialsErrorLevel = "error" | "warn" | "info" | "other"

export type LinkedinCredentialsExpiredError = {
  type: "linkedin_credentials_expired"
  expiredAt: Date
  level: "error"
}

export type LinkedinCredentialsExpiringError = {
  type: "linkedin_credentials_expiring"
  expiresAt: Date
  level: "warn"
}

export type TwitterCredentialsWrongError = {
  type: "twitter_credentials_wrong"
  level: "error"
  lastAttempt: Date
}

export type TwitterCredentialsPasskeyError = {
  type: "twitter_credentials_passkey"
  level: "error"
  lastAttempt: Date
}

export type CredentialsError =
  | LinkedinCredentialsExpiredError
  | LinkedinCredentialsExpiringError
  | TwitterCredentialsWrongError
  | TwitterCredentialsPasskeyError
