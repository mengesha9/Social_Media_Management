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
    const brightDataCustomerId = process.env.BRIGHTDATA_CUSTOMER_ID
    if (!brightDataCustomerId) {
      logger.error(`No BRIGHTDATA_CUSTOMER_ID found in environment variables`)
      return undiciFetch(input, init)
    }

    let country = "us"
    if (agentInfo) {
      let { country } = agentInfo.user.metadata
      if (!country) {
        logger.warn(`No country found for user ${agentInfo.user.id}, defaulting to us`)
        country = "us"
      }
    } else if (userId) {
      logger.debug(`Agent info not passed in, using userId`)
      const metadata = await db.query.userMetadataTable.findFirst({
        where: eq(userMetadataTable.userId, userId),
      })
      if (metadata) {
        country = metadata.country.toLowerCase()
      } else {
        logger.error(`No metadata found for user ${userId}, defaulting to us`)
        country = "us"
      }
    } else {
      logger.error(`No agent info or userId passed in, defaulting to us`)
      country = "us"
    }

    const proxyUrl = `http://brd-customer-${brightDataCustomerId}-zone-squib_isp-country-${country}:tte7tjkgka3n@brd.superproxy.io:33335`

    logger.debug(`Using proxy url for fetch: ${proxyUrl}`)

    const dispatcher = new ProxyAgent({
      uri: proxyUrl,
      // if we ever need ca
      // requestTls: {
      //   ca: [ca],
      // },
    })

    return undiciFetch(input, {
      ...init,
      dispatcher,
    })
  }
}
