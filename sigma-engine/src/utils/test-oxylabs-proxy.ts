import { fetch as undiciFetch, ProxyAgent } from "undici"
import * as dotenv from "dotenv"
import * as path from "path"
import logger from "@squib/logger"

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, "../../../.env") })

async function testOxylabsProxy() {
  const username = process.env.OXYLABS_CUSTOMER_USERNAME
  const password = process.env.OXYLABS_PASSWORD
  
  logger.info("Testing Oxylabs proxy connection", {
    context: "test-oxylabs-proxy",
    username: username || "NOT SET",
    passwordSet: !!password
  })
  
  if (!username || !password) {
    logger.error("Oxylabs credentials not found in environment variables", {
      context: "test-oxylabs-proxy"
    })
    return
  }
  
  // Test with Brooklyn, NY location
  const proxyUrl = `http://${username}-cc-US-st-us_new_york-city-brooklyn-postalcode-11226:${password}@pr.oxylabs.io:7777`
  logger.info("Proxy URL configured", {
    context: "test-oxylabs-proxy",
    proxyUrl: proxyUrl.replace(/:([^:@]+)@/, ":***@")
  })
  
  const dispatcher = new ProxyAgent({
    uri: proxyUrl,
    requestTls: {
      rejectUnauthorized: false
    },
    connect: {
      timeout: 30000
    }
  })
  
  try {
    logger.info("Testing connection to Oxylabs location endpoint", {
      context: "test-oxylabs-proxy",
      url: "https://ip.oxylabs.io/location"
    })
    const response = await undiciFetch("https://ip.oxylabs.io/location", {
      dispatcher
    })
    
    if (response.ok) {
      const data = await response.json()
      logger.info("Proxy connection successful", {
        context: "test-oxylabs-proxy",
        locationData: data
      })
    } else {
      logger.error("HTTP Error from proxy", {
        context: "test-oxylabs-proxy",
        status: response.status,
        statusText: response.statusText
      })
    }
  } catch (error) {
    logger.error("Connection failed", {
      context: "test-oxylabs-proxy",
      error: error instanceof Error ? error.message : String(error),
      cause: error instanceof Error && 'cause' in error ? (error as any).cause : undefined,
      stack: error instanceof Error ? error.stack : undefined
    })
  }
  
  // Test Twitter API endpoint
  try {
    logger.info("Testing Twitter API endpoint", {
      context: "test-oxylabs-proxy"
    })
    const twitterResponse = await undiciFetch("https://api.twitter.com/1.1/guest/activate.json", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.TWITTER_BEARER_TOKEN}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: "",
      dispatcher
    })
    
    logger.info("Twitter API response", {
      context: "test-oxylabs-proxy",
      status: twitterResponse.status,
      statusText: twitterResponse.statusText
    })
  } catch (error) {
    logger.error("Twitter API test failed", {
      context: "test-oxylabs-proxy",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })
  }
}

testOxylabsProxy().catch(error => {
  logger.error("Test script failed", {
    context: "test-oxylabs-proxy",
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined
  })
})