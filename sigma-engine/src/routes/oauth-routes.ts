import { Router, Request, Response } from "express"
import { agentManager } from "../index"
import { db, eq, actionsTable } from "@squib/db"
import { TwitterClient } from "../platforms/twitter/client"
import logger from "@squib/logger"

const router = Router()

/**
 * Validate OAuth status for an action before processing
 * Used by agent-api to check if OAuth tokens are valid before approval
 */
router.post("/actions/validate-oauth/:actionId", async (req: Request, res: Response) => {
  try {
    const { actionId } = req.params
    
    logger.info("OAuth validation requested", {
      context: 'oauth-routes.validateOAuth',
      actionId,
      timestamp: new Date().toISOString()
    })
    
    // Get action from database to find agent
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, actionId),
      with: { 
        agent: {
          with: {
            credentials: true
          }
        }
      }
    })
    
    if (!action) {
      logger.error("Action not found for OAuth validation", {
        context: 'oauth-routes.validateOAuth',
        actionId,
        timestamp: new Date().toISOString()
      })
      return res.status(404).json({ error: "Action not found" })
    }
    
    // Get agent runtime
    const runtime = agentManager.getAgent(action.agentId)
    if (!runtime) {
      logger.error("Agent runtime not found for OAuth validation", {
        context: 'oauth-routes.validateOAuth',
        actionId,
        agentId: action.agentId,
        timestamp: new Date().toISOString()
      })
      return res.status(404).json({ error: "Agent not running" })
    }
    
    // Only validate Twitter OAuth for now
    if (action.client !== "twitter") {
      logger.info("Skipping OAuth validation for non-Twitter action", {
        context: 'oauth-routes.validateOAuth',
        actionId,
        agentId: action.agentId,
        client: action.client,
        timestamp: new Date().toISOString()
      })
      return res.status(200).json({ valid: true, message: "OAuth validation not required for this platform" })
    }
    
    // Validate OAuth status
    const twitterClient = runtime.getPlatformClient() as TwitterClient
    const validation = await twitterClient.validateOAuthStatus(action.agentId)
    
    if (!validation.isValid) {
      logger.error("OAuth validation failed", {
        context: 'oauth-routes.validateOAuth',
        actionId,
        agentId: action.agentId,
        error: validation.error,
        timestamp: new Date().toISOString()
      })
      return res.status(401).json({ 
        error: "OAuth re-authentication required",
        details: validation.error 
      })
    }
    
    logger.info("OAuth validation successful", {
      context: 'oauth-routes.validateOAuth',
      actionId,
      agentId: action.agentId,
      timestamp: new Date().toISOString()
    })
    
    return res.status(200).json({ valid: true })
    
  } catch (error) {
    logger.error("OAuth validation endpoint error", {
      context: 'oauth-routes.validateOAuth',
      actionId: req.params.actionId,
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    
    return res.status(500).json({ 
      error: "Validation failed",
      details: error instanceof Error ? error.message : "Unknown error"
    })
  }
})

/**
 * Get OAuth status for multiple agents (bulk validation)
 * Used for dashboard status checks
 */
router.post("/agents/validate-oauth", async (req: Request, res: Response) => {
  try {
    const { agentIds }: { agentIds: string[] } = req.body
    
    if (!agentIds || !Array.isArray(agentIds)) {
      return res.status(400).json({ error: "agentIds array is required" })
    }
    
    logger.info("Bulk OAuth validation requested", {
      context: 'oauth-routes.bulkValidateOAuth',
      agentCount: agentIds.length,
      timestamp: new Date().toISOString()
    })
    
    const results: Record<string, { isValid: boolean, error?: string }> = {}
    
    for (const agentId of agentIds) {
      try {
        const runtime = agentManager.getAgent(agentId)
        if (!runtime) {
          results[agentId] = { isValid: false, error: "Agent not running" }
          continue
        }
        
        const platformClient = runtime.getPlatformClient()
        if (!(platformClient instanceof TwitterClient)) {
          results[agentId] = { isValid: true } // Non-Twitter platforms don't need OAuth validation
          continue
        }
        
        const validation = await platformClient.validateOAuthStatus(agentId)
        results[agentId] = validation
      } catch (error) {
        results[agentId] = { 
          isValid: false, 
          error: error instanceof Error ? error.message : "Validation error" 
        }
      }
    }
    
    logger.info("Bulk OAuth validation completed", {
      context: 'oauth-routes.bulkValidateOAuth',
      agentCount: agentIds.length,
      validCount: Object.values(results).filter(r => r.isValid).length,
      timestamp: new Date().toISOString()
    })
    
    return res.status(200).json({ results })
    
  } catch (error) {
    logger.error("Bulk OAuth validation error", {
      context: 'oauth-routes.bulkValidateOAuth',
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    
    return res.status(500).json({ 
      error: "Bulk validation failed",
      details: error instanceof Error ? error.message : "Unknown error"
    })
  }
})


export default router