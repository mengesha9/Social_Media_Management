import { getTwitterClient } from "./twitter-client"
import { Request } from "express"

export async function getUserDetails(username: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.user.details(username)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserFollowers(username: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.user.followers(username)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserFollowing(username: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.user.following(username)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserTimeline(id: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.user.timeline(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserReplies(id: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.user.replies(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getUserLikes(id: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const numericId = parseInt(id, 10) || 10
        const response = await twitter.user.likes(numericId)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getRecommendedUsers(req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.user.recommended()
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getTweetReplies(id: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.tweet.replies(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getTweetLikers(id: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.tweet.likers(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getTweetDetails(id: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.tweet.details(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function getTweetRetweeters(id: string, req?: Request, userId?: string) {
    try {
        const twitter = await getTwitterClient(req, userId)
        const response = await twitter.tweet.retweeters(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}
