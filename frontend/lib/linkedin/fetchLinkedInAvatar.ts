"use server"

import logger from "@squib/logger"
import { ApifyClient } from "apify-client"

export async function fetchLinkedInAvatar(profileUrl: string): Promise<string | null> {
  try {
    const apiToken = process.env.APIFY_API_TOKEN
    if (!apiToken) {
      return null
    }

    const client = new ApifyClient({ token: apiToken })
    const actorId = "2SyF0bVxmgGr8IVCZ"

    const run = await client.actor(actorId).call({
      profileUrls: [profileUrl],
    })

    await client.run(run.id).waitForFinish()
    const { items } = await client.dataset(run.defaultDatasetId).listItems()

    if (!items || items.length === 0) {
      return null
    }

    const profileData = items[0] as any

    const profilePictureUrl =
      getString(profileData.profilePicHighQuality) ||
      getString(profileData.profilePic) ||
      getString(profileData.profilePictureUrl) ||
      getString(profileData.profilePicture) ||
      getString(profileData.img) ||
      getString(profileData.avatar) ||
      null

    return profilePictureUrl
  } catch (error) {
    logger.error(`Failed to fetch LinkedIn avatar for ${profileUrl}:`, error)
    return null
  }
}

function getString(value: any): string | null {
  if (typeof value === "string" && value.trim() !== "") {
    return value
  }
  return null
}
