import { Router } from "express"
import { getUserFollowers, getUserFollowing, getUserReplies, getUserLikes, getRecommendedUsers, getUserDetails, getTweetReplies, getTweetLikers, getTweetDetails, getTweetRetweeters, getUserTimeline } from "../scrape/getUserData"
import { likeTweet, unlikeTweet, unretweet, follow, unfollow, retweet, reply, scheduleTweet, deleteTweet } from "../scrape/postUserData"

const router = Router()

// Health check endpoint
router.get("/health", async (req, res) => {
    if (process.env.API_KEY) {
        res.json({status: "ok"})
    } else {
        res.status(500).json({status: "error", message: "API key not found"})
    }
})

// USER ENDPOINTS

// Get user details
router.get("/user/:name", async (req, res) => {
    const { name } = req.params
    const { data, error } = await getUserDetails(name)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "User not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get user followers
router.get("/user/followers/:name", async (req, res) => {
    const { name } = req.params
    const { data, error } = await getUserFollowers(name)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Followers not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get user following
router.get("/user/following/:name", async (req, res) => {
    const { name } = req.params
    const { data, error } = await getUserFollowing(name)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Following not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get user tweets
router.get("/user/tweets/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await getUserTimeline(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Tweets not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get user replies
router.get("/user/replies/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await getUserReplies(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Replies not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get user likes
router.get("/user/likes/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await getUserLikes(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Likes not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get recommended users
router.get("/user/recommended", async (req, res) => {
    const { data, error } = await getRecommendedUsers()
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Recommended users not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// TWEET ENDPOINTS

// Get tweet replies
router.get("/tweet/replies/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await getTweetReplies(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Replies not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get tweet likers
router.get("/tweet/likers/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await getTweetLikers(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Likers not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get tweet details
router.get("/tweet/details/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await getTweetDetails(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Tweet not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Get tweet retweeters
router.get("/tweet/retweeters/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await getTweetRetweeters(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Retweeters not found"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Post like tweet
router.post("/tweet/like/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await likeTweet(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Like failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Post unlike tweet
router.post("/tweet/unlike/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await unlikeTweet(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Unlike failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Post unretweet
router.post("/tweet/unretweet/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await unretweet(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Unretweet failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Post follow user
router.post("/user/follow/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await follow(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Follow failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Post unfollow user
router.post("/user/unfollow/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await unfollow(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Unfollow failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Post retweet
router.post("/tweet/retweet/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await retweet(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Retweet failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Post reply to tweet
router.post("/tweet/reply/:id", async (req, res) => {
    const { id } = req.params
    const { message, media } = req.body
    const { data, error } = await reply(id, message, media || [])
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Reply failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Post schedule tweet
router.post("/tweet/schedule", async (req, res) => {
    const { message, date } = req.body
    const { data, error } = await scheduleTweet(message, new Date(date))
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Schedule failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

// Delete tweet
router.get("/tweet/:id", async (req, res) => {
    const { id } = req.params
    const { data, error } = await deleteTweet(id)
    if (!data || error){
        res.status(404).json({status: "error", message: error?.toString() || "Delete failed"})
    } else {
        res.json({status: "success", data: data})
    }
})

export default router