import { INewTweetMedia } from "rettiwt-api"
import { getTwitterClient } from "../utils/twitter-client"

export async function likeTweet(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.like(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function unlikeTweet(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.unlike(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function unretweet(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.unretweet(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function follow(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.user.follow(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function unfollow(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.user.unfollow(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function retweet(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.retweet(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function reply(id: string, message: string, media: INewTweetMedia[], userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.post({text: message, replyTo: id, media: media})
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function scheduleTweet(message: string, date: Date, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.schedule({text: message, scheduleFor: date})
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}

export async function deleteTweet(id: string, userId?: string) {
    try {
        const twitter = await getTwitterClient(userId)
        const response = await twitter.tweet.unpost(id)
        return { data: response, error: null }
    } catch (error) {
        return { data: null, error }
    }
}







