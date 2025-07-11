import { InferSelectModel, userMetadataTable } from "@squib/db"
import logger from "@squib/logger"

export interface AgentProxyConfig {
  enabled: boolean
  proxyUrl?: string
  ca?: string
}

export function getAgentProxyConfig(
  userData: InferSelectModel<typeof userMetadataTable>,
): AgentProxyConfig {
  try {
    const brightDataCustomerId = process.env.BRIGHTDATA_CUSTOMER_ID
    if (!brightDataCustomerId) {
      logger.error(`No BRIGHTDATA_CUSTOMER_ID found in environment variables`)
      return { enabled: false }
    }

    if (!userData) {
      logger.warn(`No proxy configuration found for user`)
      return { enabled: false }
    }

    const { country, state, city } = userData
    if (!country) {
      logger.warn(`No country found for user`)
      return { enabled: false }
    }

    // make \n actual newlines
    const ca = process.env.BRIGHT_DATA_CA?.replace(/\\n/g, "\n")
    const proxyUrl = `http://brd-customer-hl_dd284151-zone-squib_isp-country-${country}:tte7tjkgka3n@brd.superproxy.io:33335`
    // const proxyUrl = `http://brd-customer-${brightDataCustomerId}-zone-squib_main-country-${country}${city ? `-city-${city}` : state ? `-state-${state}` : ""}:f8ip9pd37k19@brd.superproxy.io:33335`

    return {
      enabled: true,
      proxyUrl,
      ca,
    }
  } catch (error) {
    logger.error(`Failed to get proxy config for user:`, error)
    return { enabled: false }
  }
}
