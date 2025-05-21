import { getTwitterClient } from "../utils/twitter-client"

export async function getUserDetails(username: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.user.details(username)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserFollowers(username: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.user.followers(username)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserFollowing(username: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.user.following(username)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserTimeline(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.user.timeline(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserReplies(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.user.replies(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserLikes(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const numericId = parseInt(id, 10) || 10
        const response = await twitter.user.likes(numericId)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getRecommendedUsers(userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.user.recommended()
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getTweetReplies(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.replies(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getTweetLikers(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.likers(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getTweetDetails(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.details(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getTweetRetweeters(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.retweeters(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}
