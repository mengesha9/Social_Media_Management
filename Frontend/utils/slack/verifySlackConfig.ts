import { getPrivateEnv } from "../getPrivateEnv"

export const verifySlackConfig = async () => {
  try {
    const slackToken = getPrivateEnv("SLACK_BOT_TOKEN")
    if (!slackToken) {
      return { valid: false, error: "SLACK_BOT_TOKEN is not set" }
    }

    const channelId = getPrivateEnv("SLACK_USER_SIGNUPS_CHANNEL_ID")
    if (!channelId) {
      return { valid: false, error: "SLACK_USER_SIGNUPS_CHANNEL_ID is not set" }
    }

    // Test API connection by checking auth
    const authResponse = await fetch("https://slack.com/api/auth.test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${slackToken}`
      }
    })
    
    const authResult = await authResponse.json()
    
    if (!authResult.ok) {
      return { 
        valid: false, 
        error: `Slack token validation failed: ${authResult.error}`,
        details: authResult
      }
    }
    
    // Test channel access
    const channelResponse = await fetch(`https://slack.com/api/conversations.info?channel=${channelId}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${slackToken}`
      }
    })
    
    const channelResult = await channelResponse.json()
    
    if (!channelResult.ok) {
      return { 
        valid: false, 
        error: `Slack channel validation failed: ${channelResult.error}`,
        details: channelResult
      }
    }
    
    return { 
      valid: true, 
      botInfo: authResult, 
      channelInfo: channelResult 
    }
  } catch (error) {
    return { 
      valid: false, 
      error: `Slack configuration verification failed: ${error instanceof Error ? error.message : String(error)}`
    }
  }
} 