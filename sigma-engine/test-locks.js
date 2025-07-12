const fetch = require("node-fetch")

const API_BASE = process.env.API_BASE || "http://localhost:3000"

async function testLockCoordination() {
  console.log("Testing Agent Lock Coordination...\n")

  try {
    // 1. Get lock diagnostics
    console.log("1. Getting lock diagnostics...")
    const diagnostics = await fetch(`${API_BASE}/diagnostics/locks`)
    const diagData = await diagnostics.json()
    console.log("Diagnostics:", JSON.stringify(diagData.data, null, 2))

    // 2. Get owned agents
    console.log("\n2. Getting owned agents...")
    const owned = await fetch(`${API_BASE}/status/owned`)
    const ownedData = await owned.json()
    console.log("Owned agents:", JSON.stringify(ownedData.data, null, 2))

    // 3. Get all agent statuses
    console.log("\n3. Getting all agent statuses...")
    const status = await fetch(`${API_BASE}/status`)
    const statusData = await status.json()
    console.log("All agents:", JSON.stringify(statusData, null, 2))
  } catch (error) {
    console.error("Test failed:", error)
  }
}

// Run the test
testLockCoordination()
