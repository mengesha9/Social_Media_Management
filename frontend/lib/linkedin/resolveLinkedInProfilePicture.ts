"use server"

import { credentialsTable, db, LinkedInCredentials } from "@squib/db"
import { decryptToken } from "@squib/encryption"
import { and, eq } from "drizzle-orm"

export async function resolveLinkedInProfilePicture(
  credentialsId: string,
  urn: string,
): Promise<string | null> {
  try {
    if (!urn || !urn.startsWith("urn:li:digitalmediaAsset:")) {
      return null
    }

    if (!credentialsId) {
      return null
    }

    const credential = await db.query.credentialsTable.findFirst({
      where: and(eq(credentialsTable.id, credentialsId), eq(credentialsTable.client, "linkedin")),
    })

    if (!credential?.data) {
      return null
    }

    const creds = credential.data as LinkedInCredentials
    const accessToken = decryptToken(creds.accessToken)

    if (!accessToken) {
      return null
    }

    const response = await fetch(
      "https://api.linkedin.com/v2/me?projection=(profilePicture(displayImage~:playableStreams))",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "LinkedIn-Version": "202509",
        },
      },
    )

    if (!response.ok) {
      return null
    }

    const data = await response.json()
    const profilePicture = data.profilePicture
    const displayImageData = (profilePicture as any)?.["displayImage~"]

    if (displayImageData?.elements?.[0]?.identifiers?.[0]?.identifier) {
      return displayImageData.elements[0].identifiers[0].identifier
    }

    return null
  } catch (error) {
    return null
  }
}
