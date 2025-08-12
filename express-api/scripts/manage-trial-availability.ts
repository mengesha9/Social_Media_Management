#!/usr/bin/env node

import { config } from "dotenv"
import { 
  updateUserTrialAvailability, 
  grantPromotionalAccess, 
  endPromotionalAccess 
} from "../src/admin/updateUserTrialAvailability"

// Load environment variables
config({ path: "../../.env" })

// Parse command line arguments
const [,, command, userId, ...args] = process.argv

function printUsage() {
  console.log(`
Usage: npm run manage-trial [command] [userId] [options]

Commands:
  set-trial [userId] [true|false]     - Set trial availability for a user
  grant [userId] [plan] [days?]        - Grant promotional access (plan: standard|pro)
  end [userId]                         - End promotional access

Examples:
  npm run manage-trial set-trial user123 false
  npm run manage-trial grant user123 pro 30
  npm run manage-trial end user123
`)
  process.exit(1)
}

async function main() {
  if (!command || !userId) {
    printUsage()
  }

  switch (command) {
    case "set-trial": {
      const trialAvailability = args[0] === "true"
      console.log(`Setting trial availability for user ${userId} to ${trialAvailability}...`)
      const result = await updateUserTrialAvailability(userId, trialAvailability)
      if (result.success) {
        console.log("✅ Success:", result.data)
      } else {
        console.error("❌ Error:", result.error)
        process.exit(1)
      }
      break
    }

    case "grant": {
      const plan = args[0] as "standard" | "pro"
      const days = args[1] ? parseInt(args[1]) : undefined
      
      if (!["standard", "pro"].includes(plan)) {
        console.error("❌ Error: Plan must be 'standard' or 'pro'")
        printUsage()
      }
      
      console.log(`Granting ${plan} access to user ${userId} for ${days || 'unlimited'} days...`)
      const result = await grantPromotionalAccess(userId, plan, days)
      if (result.success) {
        console.log("✅ Success:", result.data)
      } else {
        console.error("❌ Error:", result.error)
        process.exit(1)
      }
      break
    }

    case "end": {
      console.log(`Ending promotional access for user ${userId}...`)
      const result = await endPromotionalAccess(userId)
      if (result.success) {
        console.log("✅ Success:", result.data)
      } else {
        console.error("❌ Error:", result.error)
        process.exit(1)
      }
      break
    }

    default:
      console.error(`❌ Unknown command: ${command}`)
      printUsage()
  }

  process.exit(0)
}

main().catch(error => {
  console.error("❌ Unexpected error:", error)
  process.exit(1)
})