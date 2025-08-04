import { fetch as undiciFetch, ProxyAgent } from "undici"
import * as dotenv from "dotenv"
import * as path from "path"

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, "../../../.env") })

async function testOxylabsProxy() {
  const username = process.env.OXYLABS_CUSTOMER_USERNAME
  const password = process.env.OXYLABS_PASSWORD
  
  console.log("Testing Oxylabs proxy connection...")
  console.log("Username:", username || "NOT SET")
  console.log("Password:", password ? "SET" : "NOT SET")
  
  if (!username || !password) {
    console.error("❌ Oxylabs credentials not found in environment variables")
    return
  }
  
  // Test with Brooklyn, NY location
  const proxyUrl = `http://${username}-cc-US-st-us_new_york-city-brooklyn-postalcode-11226:${password}@pr.oxylabs.io:7777`
  console.log("\nProxy URL (password hidden):", proxyUrl.replace(/:([^:@]+)@/, ":***@"))
  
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
    console.log("\nTesting connection to https://ip.oxylabs.io/location...")
    const response = await undiciFetch("https://ip.oxylabs.io/location", {
      dispatcher
    })
    
    if (response.ok) {
      const data = await response.json()
      console.log("✅ Proxy connection successful!")
      console.log("Location data:", JSON.stringify(data, null, 2))
    } else {
      console.error("❌ HTTP Error:", response.status, response.statusText)
    }
  } catch (error) {
    console.error("❌ Connection failed:", error)
    if (error instanceof Error) {
      console.error("Error details:", error.message)
      if ('cause' in error) {
        console.error("Cause:", (error as any).cause)
      }
    }
  }
  
  // Test Twitter API endpoint
  try {
    console.log("\nTesting Twitter API endpoint...")
    const twitterResponse = await undiciFetch("https://api.twitter.com/1.1/guest/activate.json", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.TWITTER_BEARER_TOKEN}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: "",
      dispatcher
    })
    
    console.log("Twitter API response:", twitterResponse.status, twitterResponse.statusText)
  } catch (error) {
    console.error("❌ Twitter API test failed:", error)
  }
}

testOxylabsProxy().catch(console.error)