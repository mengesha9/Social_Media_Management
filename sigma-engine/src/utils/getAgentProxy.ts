import { FullAgent } from "../types/agent"
import { getProxyConfig, createProxyAgent } from "./proxyConfig"
import { logger } from "./logger"

export interface AgentProxyConfig {
  enabled: boolean
  proxyUrl?: string
  proxyPool?: string
  region?: string
}

export function getAgentProxyConfig(agentData: FullAgent): AgentProxyConfig {
  try {
    // Check if user has proxy configuration
    const userProxy = agentData.user?.proxy

    if (!userProxy?.proxyPool) {
      logger.debug(`No proxy configuration found for agent ${agentData.id}`)
      return { enabled: false }
    }

    // Get proxy pool configuration
    const proxyConfig = getProxyConfig(userProxy.proxyPool)

    if (!proxyConfig) {
      logger.warn(
        `Invalid proxy pool '${userProxy.proxyPool}' for agent ${agentData.id}`
      )
      return { enabled: false }
    }

    // Create proxy URL
    const proxyUrl = createProxyAgent(proxyConfig)

    logger.info(
      `Agent ${agentData.id} will use proxy pool '${userProxy.proxyPool}' (${proxyConfig.region})`
    )

    return {
      enabled: true,
      proxyUrl,
      proxyPool: userProxy.proxyPool,
      region: proxyConfig.region,
    }
  } catch (error) {
    logger.error(`Failed to get proxy config for agent ${agentData.id}:`, error)
    return { enabled: false }
  }
}
