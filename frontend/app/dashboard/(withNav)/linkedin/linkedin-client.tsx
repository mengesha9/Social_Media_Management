"use client"

import { Button } from "@/components/ui/button"
import { useEffect, useState } from "react"

export default function LinkedinClient() {
  const [authUrl, setAuthUrl] = useState("")

  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID!
    // const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/linkedin/callback`
    const redirectUri = `http://localhost:3001/api/linkedin/callback`
    const scope = "openid profile w_member_social email"
    const url = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}`
    setAuthUrl(url)
  }, [])

  return (
    <div>
      <h1>Login</h1>
      <a href={authUrl}>
        <Button>Sign in with LinkedIn</Button>
      </a>
    </div>
  )
}
