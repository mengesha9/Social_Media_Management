"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { headers } from "next/headers"

export async function sendEnterpriseNotification() {
  try {
    const headersList = await headers()
    const APP_URL = headersList.get("X-App-Url")
    const SENDGRID_KEY = getPrivateEnv("SENDGRID_API_KEY")

    if (!APP_URL) {
      return { data: null, error: "App URL not found" }
    }
    if (!SENDGRID_KEY) {
      return { data: null, error: "SendGrid API Key not found" }
    }

    const { data, error } = await getUserInfo()
    if (!data || error) {
      return { data: null, error: "User not found" }
    }

    // TODO: Add the proper email to the to field
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: "dj@heysquib.com", name: "Donald Nash" }],
            subject: "New Enterprise Plan Interest",
          },
        ],
        from: {
          email: "matt@heysquib.com",
          name: "Agents by Squib",
        },
        content: [
          {
            type: "text/html",
            value: `
                  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2>Enterprise Plan Interest</h2>
                    <p>A user has shown interest in the Enterprise Plan.</p>
                    <p><strong>User Details:</strong></p>
                    <ul>
                      <li>Name: ${data.fullName}</li>
                      <li>Email: ${data.email}</li>
                    </ul>
                    <p>Please reach out to this user to discuss Enterprise Plan options.</p>
                  </div>
                `,
          },
        ],
      }),
    })
    if (!response.ok) {
      return { data: null, error: "Failed to send enterprise notification" }
    }

    return { data: true, error: null }
  } catch {
    return { data: null, error: "Failed to send enterprise notification" }
  }
}
