import { Router } from "express"
import { getUserFollowers, getUserFollowing, getUserReplies, getUserLikes, getRecommendedUsers, getUserDetails, getTweetReplies, getTweetLikers, getTweetDetails, getTweetRetweeters, getUserTimeline } from "../scrape/getUserData"
import { likeTweet, unlikeTweet, unretweet, follow, unfollow, retweet, reply, scheduleTweet, deleteTweet } from "../scrape/postUserData"
import { getTwitterClient } from "../utils/twitter-client"
import { db, userCookiesTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { Rettiwt } from "rettiwt-api"

// Extend Express Request to include twitterClient
declare global {
  namespace Express {
    interface Request {
      twitterClient?: Rettiwt;
      userId?: string;
    }
  }
}

const router = Router()

// Log that routes are being registered
console.log("Registering scrape routes...");

// Authentication middleware to extract user ID from headers and initialize Twitter client
router.use(async (req, res, next) => {
    // Check for user ID in headers - try both lowercase and uppercase
    const userId = req.headers["x-user-id"] as string || req.headers["X-USER-ID"] as string
    
    console.log("Headers received:", JSON.stringify(req.headers))
    console.log("User ID from header:", userId)
    
    // Store userId on request object
    if (userId) {
        req.userId = userId
        
        try {
            // Get the Twitter client with the user's credentials
            const twitterClient = await getTwitterClient(userId)
            
            // Attach the Twitter client to the request object
            req.twitterClient = twitterClient
            
            console.log("Twitter client initialized for user:", userId)
        } catch (error) {
            console.error("Error initializing Twitter client:", error)
            // Continue even if Twitter client initialization fails
            // The default client will be used
        }
    }
    
    // Create default client if no user-specific client was created
    if (!req.twitterClient) {
        req.twitterClient = new Rettiwt()
        console.log("Using default Twitter client (no user credentials)")
    }
    
    // Continue processing the request
    next()
})


// Health check endpoint with Twitter cookie verification
router.get("/health", async (req, res) => {
    // Adding a console log
    console.log("Health endpoint called")
    const userId = req.userId
    
    if (userId) {
        try {
            // Check if we can find the Twitter cookie
            const userCookies = await db.select().from(userCookiesTable).where(eq(userCookiesTable.userId, userId))
            
            if (userCookies && userCookies.length > 0) {
                const twitterCookie = userCookies[0]?.twitterCookie
                
                if (twitterCookie) {
                    res.json({
                        status: "ok", 
                        message: "Twitter cookie found",
                        userId: userId,
                        cookiePresent: true,
                        clientInitialized: req.twitterClient ? true : false
                    })
                    return
                } else {
                    res.json({
                        status: "warning", 
                        message: "User found but no Twitter cookie is set",
                        userId: userId,
                        cookiePresent: false
                    })
                    return
                }
            } else {
                res.json({
                    status: "warning", 
                    message: "User not found in user_cookies table",
                    userId: userId,
                    cookiePresent: false
                })
                return
            }
        } catch (error) {
            console.error("Error checking user cookie:", error)
            const errorMessage = error instanceof Error ? error.message : String(error)
            res.status(500).json({
                status: "error", 
                message: "Error checking Twitter cookie",
                error: errorMessage
            })
            return
        }
    } else {
        res.status(400).json({
            status: "error", 
            message: "No user ID provided in headers"
        })
    }
})

// Simple test route to verify the router is working
router.get("/test", (req, res) => {
    console.log("Scrape test route called")
    res.json({ message: "Scrape router test route is working" })
})

// USER ENDPOINTS

// Get user details
router.get("/user/name", async (req, res) => {
    const { name } = req.query
    
    try {
        const response = await getUserDetails(name as string)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "User not found"})
    }
})

// Get user followers
router.get("/user/followers/:name", async (req, res) => {
    const { name } = req.params
    
    try {
        const response = await getUserFollowers(name)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Followers not found"})
    }
})

// Get user following
router.get("/user/following/:name", async (req, res) => {
    const { name } = req.params
    
    try {
        const response = await getUserFollowing(name)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Following not found"})
    }
})

// Get user tweets
router.get("/user/tweets/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await getUserTimeline(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Tweets not found"})
    }
})

// Get user replies
router.get("/user/replies/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await getUserReplies(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Replies not found"})
    }
})

// Get user likes
router.get("/user/likes/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await getUserLikes(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Likes not found"})
    }
})

// Get recommended users
router.get("/user/recommended", async (req, res) => {
    try {
        const response = await getRecommendedUsers()
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Recommended users not found"})
    }
})

// TWEET ENDPOINTS

// Get tweet replies
router.get("/tweet/replies/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await getTweetReplies(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Replies not found"})
    }
})

// Get tweet likers
router.get("/tweet/likers/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await getTweetLikers(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Likers not found"})
    }
})

// Get tweet details
router.get("/tweet/details/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await getTweetDetails(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Tweet not found"})
    }
})

// Get tweet retweeters
router.get("/tweet/retweeters/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await getTweetRetweeters(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Retweeters not found"})
    }
})

// Post like tweet
router.post("/tweet/like/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await likeTweet(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Like failed"})
    }
})

// Post unlike tweet
router.post("/tweet/unlike/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await unlikeTweet(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Unlike failed"})
    }
})

// Post unretweet
router.post("/tweet/unretweet/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await unretweet(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Unretweet failed"})
    }
})

// Post follow user
router.post("/user/follow/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await follow(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Follow failed"})
    }
})

// Post unfollow user
router.post("/user/unfollow/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await unfollow(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Unfollow failed"})
    }
})

// Post retweet
router.post("/tweet/retweet/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await retweet(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Retweet failed"})
    }
})

// Post reply to tweet
router.post("/tweet/reply/:id", async (req, res) => {
    const { id } = req.params
    const { message, media } = req.body
    
    try {
        const response = await reply(id, message, media || [])
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Reply failed"})
    }
})

// Post schedule tweet
router.post("/tweet/schedule", async (req, res) => {
    const { message, date } = req.body
    
    try {
        const response = await scheduleTweet(message, date)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Schedule failed"})
    }
})

// Delete tweet
router.get("/tweet/:id", async (req, res) => {
    const { id } = req.params
    
    try {
        const response = await deleteTweet(id)
        res.json({status: "success", data: response})
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        res.status(404).json({status: "error", message: errorMessage || "Delete failed"})
    }
})

export default router