export const INVITATION_ERRORS = {
  RATE_LIMIT_EXCEEDED: 'You have exceeded the invitation limit. Please try again later.',
  INVALID_EMAIL: 'Please provide a valid email address.',
  INVALID_SLACK_ID: 'Please provide a valid Slack user ID.',
  INVITATION_FAILED: 'Failed to send invitation. Please try again.',
  ALREADY_INVITED: 'An invitation has already been sent to this address.',
  USER_NOT_FOUND: 'User not found or not authenticated.',
  INTERNAL_ERROR: 'Internal server error occurred.',
  MISSING_SLACK_TOKEN: 'Slack configuration is missing or invalid.'
} as const

export type InvitationErrorCode = keyof typeof INVITATION_ERRORS