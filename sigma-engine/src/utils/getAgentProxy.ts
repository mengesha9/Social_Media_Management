import { InferSelectModel, userMetadataTable } from "@squib/db"
import logger from "@squib/logger"

export interface AgentProxyConfig {
  enabled: boolean
  proxyUrl?: string
  ca?: string
}

interface ProxyLocationData {
  country: string
  state?: string | null
  city?: string | null
  zip?: string | null
}

export function getAgentProxyConfig(
  userData: InferSelectModel<typeof userMetadataTable> | null,
  agentProxyLocation?: {
    proxyCountry: string | null
    proxyState: string | null
    proxyCity: string | null
    proxyZip: string | null
    proxyLocationSelected: boolean
  } | null,
): AgentProxyConfig {
  try {
    // Check if we're using Oxylabs
    const useOxylabs = process.env.USE_OXYLABS === "true"
    const oxylabsUsername = process.env.OXYLABS_CUSTOMER_USERNAME
    const oxylabsPassword = process.env.OXYLABS_PASSWORD

    if (!useOxylabs) {
      const brightDataCustomerId = process.env.BRIGHTDATA_CUSTOMER_ID
      if (!brightDataCustomerId) {
        logger.error(`No BRIGHTDATA_CUSTOMER_ID found in environment variables`)
        return { enabled: false }
      }
    }

    let locationData: ProxyLocationData | null = null

    if (agentProxyLocation?.proxyLocationSelected && agentProxyLocation.proxyCountry) {
      locationData = {
        country: agentProxyLocation.proxyCountry,
        state: agentProxyLocation.proxyState || undefined,
        city: agentProxyLocation.proxyCity || undefined,
        zip: agentProxyLocation.proxyZip || undefined,
      }
    } else if (userData?.country) {
      locationData = {
        country: userData.country,
        state: userData.state || undefined,
        city: userData.city || undefined,
        zip: userData.zip || undefined,
      }
    }

    if (!locationData || !locationData.country) {
      logger.warn(`No proxy configuration found (agent-specific or user metadata)`)
      return { enabled: false }
    }

    const { country, state, city, zip } = locationData

    let proxyUrl: string

    if (useOxylabs) {
      // Build Oxylabs proxy URL with geolocation parameters
      let usernameParams = [oxylabsUsername]

      // Add country (required)
      if (country) {
        usernameParams.push(`cc-${country.toUpperCase()}`)
      }

      // Add state for US (format: st-us_california)
      if (state && country === "us") {
        const formattedState = state.toLowerCase().replace(/\s+/g, "_")
        usernameParams.push(`st-us_${formattedState}`)
      }

      // Add city (format: city-new_york)
      if (city) {
        const formattedCity = city.toLowerCase().replace(/\s+/g, "_")
        usernameParams.push(`city-${formattedCity}`)
      }

      // Add ZIP for US only
      if (zip && country === "us") {
        usernameParams.push(`postalcode-${zip}`)
      }

      // Oxylabs endpoint
      proxyUrl = `http://${usernameParams.join("-")}:${oxylabsPassword}@pr.oxylabs.io:7777`

      logger.info("Using Oxylabs proxy:", {
        country,
        state,
        city,
        zip,
        endpoint: "pr.oxylabs.io:7777",
      })
    } else {
      // Brightdata proxy logic (existing code)
      // Default to residential proxies for better geolocation accuracy
      const useResidentialProxy = process.env.BRIGHTDATA_USE_RESIDENTIAL !== "false"
      const zoneName = useResidentialProxy ? "squib_residential" : "squib_isp"

      // Get proxy passwords from environment
      const residentialPassword = process.env.BRIGHTDATA_RESIDENTIAL_PASSWORD || "clqkj16y7nzl"
      const ispPassword = process.env.BRIGHTDATA_ISP_PASSWORD || "tte7tjkgka3n"

      if (useResidentialProxy) {
        // For now, use simple proxy without geolocation until we fix the targeting syntax
        // TODO: Fix geolocation syntax for residential proxies
        proxyUrl = `http://brd-customer-hl_dd284151-zone-${zoneName}:${residentialPassword}@brd.superproxy.io:33335`

        logger.warn("Using simple residential proxy without geolocation targeting", {
          country,
          state,
          city,
          zip,
          reason: "Geolocation parameters causing 407 errors",
        })
      } else {
        // ISP proxies only support country-level targeting
        proxyUrl = `http://brd-customer-hl_dd284151-zone-${zoneName}-country-${country.toLowerCase()}:${ispPassword}@brd.superproxy.io:33335`
      }
    }

    logger.info(`Generated proxy URL for user location:`, {
      country,
      state,
      city,
      zip,
      proxyUrl: proxyUrl.replace(/:.*@/, ":***@"), // Hide password in logs
      proxyService: useOxylabs ? "Oxylabs" : "Brightdata",
    })

    // make \n actual newlines
    const ca = useOxylabs ? undefined : process.env.BRIGHT_DATA_CA?.replace(/\\n/g, "\n")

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
