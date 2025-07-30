import logger from "@squib/logger"
import { fetch as undiciFetch, RequestInfo, RequestInit, ProxyAgent } from "undici"
import { db, eq, userMetadataTable } from "@squib/db"
import { FullAgent } from "sigma-engine/src/types/agent"

export default function getProxiedFetch({
  agentInfo,
  userId,
}: {
  agentInfo?: FullAgent
  userId?: string
}) {
  return async (input: RequestInfo, init?: RequestInit) => {
    logger.info("[PROXY DEBUG] getProxiedFetch called for:", {
      url: input.toString(),
      userId,
      hasAgentInfo: !!agentInfo
    })
    
    // Check if we're using Oxylabs
    const useOxylabs = process.env.USE_OXYLABS === "true"
    const oxylabsUsername = process.env.OXYLABS_CUSTOMER_USERNAME
    const oxylabsPassword = process.env.OXYLABS_PASSWORD
    
    logger.info("[PROXY DEBUG] Environment check:", {
      USE_OXYLABS: process.env.USE_OXYLABS,
      OXYLABS_CUSTOMER_USERNAME: oxylabsUsername ? "SET" : "NOT SET",
      OXYLABS_PASSWORD: oxylabsPassword ? "SET" : "NOT SET",
      useOxylabs,
      username_value: oxylabsUsername ? oxylabsUsername.substring(0, 10) + "..." : "undefined"
    })
    
    if (useOxylabs && (!oxylabsUsername || !oxylabsPassword)) {
      logger.error("[PROXY DEBUG] Oxylabs enabled but credentials missing:", {
        hasUsername: !!oxylabsUsername,
        hasPassword: !!oxylabsPassword,
        username: oxylabsUsername,
        env_keys: Object.keys(process.env).filter(k => k.includes("OXYLABS"))
      })
      return undiciFetch(input, init)
    }
    // Fallback to Brightdata if Oxylabs is not enabled
    if (!useOxylabs) {
      const brightDataCustomerId = process.env.BRIGHTDATA_CUSTOMER_ID
      logger.info("[PROXY DEBUG] Using Brightdata - Environment variables:", {
        BRIGHTDATA_CUSTOMER_ID: brightDataCustomerId || "NOT SET",
        BRIGHTDATA_USE_RESIDENTIAL: process.env.BRIGHTDATA_USE_RESIDENTIAL || "NOT SET",
        BRIGHTDATA_RESIDENTIAL_PASSWORD: process.env.BRIGHTDATA_RESIDENTIAL_PASSWORD ? "SET" : "NOT SET",
        BRIGHTDATA_ISP_PASSWORD: process.env.BRIGHTDATA_ISP_PASSWORD ? "SET" : "NOT SET"
      })
      
      if (!brightDataCustomerId) {
        logger.error(`No BRIGHTDATA_CUSTOMER_ID found in environment variables`)
        return undiciFetch(input, init)
      }
    } else {
      logger.info("[PROXY DEBUG] Using Oxylabs proxy service")
    }

    let metadata: { country: string; state?: string; city?: string; zip?: string } = {
      country: "us"
    }
    
    if (agentInfo) {
      const userMetadata = agentInfo.user.metadata
      metadata = {
        country: userMetadata.country || "us",
        state: userMetadata.state ?? undefined,
        city: userMetadata.city ?? undefined,
        zip: userMetadata.zip ?? undefined
      }
      if (!metadata.country) {
        logger.warn(`No country found for user ${agentInfo.user.id}, defaulting to us`)
        metadata.country = "us"
      }
    } else if (userId) {
      logger.debug(`[PROXY DEBUG] Agent info not passed in, using userId: ${userId}`)
      const dbMetadata = await db.query.userMetadataTable.findFirst({
        where: eq(userMetadataTable.userId, userId),
      })
      
      if (dbMetadata) {
        metadata = {
          country: dbMetadata.country.toLowerCase(),
          state: dbMetadata.state ?? undefined,
          city: dbMetadata.city ?? undefined,
          zip: dbMetadata.zip ?? undefined
        }
      } else {
        logger.error(`[PROXY DEBUG] No metadata found for user ${userId}, defaulting to us`)
        metadata = { country: "us" }
      }
    } else {
      metadata = { country: "us" }
    }
    
    let proxyUrl: string
    
    if (useOxylabs) {
      // Build Oxylabs proxy URL with geolocation parameters
      let usernameParams = [oxylabsUsername]
      
      // Add country (required)
      if (metadata.country) {
        usernameParams.push(`cc-${metadata.country.toUpperCase()}`)
      }
      
      // Add state for US (format: st-us_california)
      if (metadata.state && metadata.country === "us") {
        const formattedState = metadata.state.toLowerCase().replace(/\s+/g, "_")
        usernameParams.push(`st-us_${formattedState}`)
      }
      
      // Add city (format: city-new_york)
      if (metadata.city) {
        const formattedCity = metadata.city.toLowerCase().replace(/\s+/g, "_")
        usernameParams.push(`city-${formattedCity}`)
      }
      
      // Add ZIP for US only
      if (metadata.zip && metadata.country === "us") {
        usernameParams.push(`postalcode-${metadata.zip}`)
      }
      
      // Oxylabs endpoint
      proxyUrl = `http://${usernameParams.join("-")}:${oxylabsPassword}@pr.oxylabs.io:7777`
      
      logger.info("[PROXY DEBUG] Using Oxylabs proxy:", {
        country: metadata.country,
        state: metadata.state,
        city: metadata.city,
        zip: metadata.zip,
        endpoint: "pr.oxylabs.io:7777",
        fullProxyUrl: proxyUrl.replace(/:([^:@]+)@/, ":***@") // Hide password in logs
      })
    } else {
      // Brightdata proxy logic (existing code)
      // Check if this is a Twitter API endpoint that requires ISP proxy
      const isTwitterEndpoint = typeof input === 'string' && (input.includes('twitter.com') || input.includes('x.com'))
      
      // Use ISP proxies for Twitter (residential requires KYC for POST requests)
      // Use residential for everything else
      const useResidentialProxy = !isTwitterEndpoint && process.env.BRIGHTDATA_USE_RESIDENTIAL !== "false"
      const zoneName = useResidentialProxy ? "squib_residential" : "squib_isp"
      
      // Get proxy passwords from environment
      const residentialPassword = process.env.BRIGHTDATA_RESIDENTIAL_PASSWORD || "clqkj16y7nzl"
      const ispPassword = "tte7tjkgka3n"
      const brightDataCustomerId = process.env.BRIGHTDATA_CUSTOMER_ID
      
      if (isTwitterEndpoint) {
        logger.info("[PROXY DEBUG] Using ISP proxy for Twitter endpoint (residential requires KYC for POST)")
      }
      
      logger.info("[PROXY DEBUG] Proxy configuration:", {
        useResidentialProxy,
        zoneName,
        hasResidentialPassword: !!residentialPassword,
        hasIspPassword: !!ispPassword
      })
      
      if (useResidentialProxy) {
        // For now, use simple proxy without geolocation until we fix the targeting syntax
        // TODO: Fix geolocation syntax for residential proxies
        proxyUrl = `http://brd-customer-${brightDataCustomerId}-zone-${zoneName}:${residentialPassword}@brd.superproxy.io:33335`
      } else {
        // Use ISP proxy
        proxyUrl = `http://brd-customer-${brightDataCustomerId}-zone-${zoneName}:${ispPassword}@brd.superproxy.io:33335`
      }
      
      logger.debug(`Using proxy url for fetch: ${proxyUrl}`)
    }

    try {
      const dispatcher = new ProxyAgent({
        uri: proxyUrl,
        requestTls: {
          // Required for proxies to work with HTTPS
          rejectUnauthorized: false,
          // if we ever need ca
          // ca: [ca],
        },
        connect: {
          timeout: 30000 // 30 second timeout
        }
      })
      
      logger.info("[PROXY DEBUG] ProxyAgent created successfully")

      const response = await undiciFetch(input, {
        ...init,
        dispatcher,
      })
      
      
      return response
    } catch (error) {
      const errorDetails: any = {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      }
      
      // Handle error cause if available (ES2022+)
      if (error instanceof Error && 'cause' in error) {
        const cause = (error as any).cause
        if (cause instanceof Error) {
          errorDetails.cause = cause.message
        }
        if (cause && typeof cause === 'object' && 'code' in cause) {
          errorDetails.code = cause.code
        }
      }
      
      logger.error("[PROXY DEBUG] Fetch failed with error:", errorDetails)
      throw error
    }
  }
}
