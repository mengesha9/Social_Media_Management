import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { platform, profileUrl, email } = body

    // Validate required fields
    if (!platform || !profileUrl) {
      return NextResponse.json(
        { success: false, error: "Platform and profileUrl are required" },
        { status: 400 }
      )
    }

    // Validate platform
    if (!["linkedin", "twitter"].includes(platform)) {
      return NextResponse.json(
        { success: false, error: "Platform must be either 'linkedin' or 'twitter'" },
        { status: 400 }
      )
    }

    // Validate URL matches platform
    const isLinkedInUrl = profileUrl.toLowerCase().includes('linkedin.com')
    const isTwitterUrl = profileUrl.toLowerCase().includes('twitter.com') || profileUrl.toLowerCase().includes('x.com')
    
    if (platform === 'linkedin' && !isLinkedInUrl) {
      return NextResponse.json(
        { success: false, error: "Please provide a LinkedIn profile URL for LinkedIn analysis" },
        { status: 400 }
      )
    }
    
    if (platform === 'twitter' && !isTwitterUrl) {
      return NextResponse.json(
        { success: false, error: "Please provide a Twitter/X profile URL for Twitter analysis" },
        { status: 400 }
      )
    }

    // Call the agent-api to start the brand audit
    const response = await fetch(`${process.env.NEXT_PUBLIC_GO_API_URL}/brand-audit/start`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        platform,
        profileUrl,
        email,
      }),
    })

    if (!response.ok) {
      const contentType = response.headers.get("content-type")
      let error
      
      if (contentType && contentType.includes("application/json")) {
        try {
          error = await response.json()
        } catch {
          error = { error: "Failed to start brand audit" }
        }
      } else {
        const text = await response.text()
        console.error("Non-JSON response from brand audit API:", {
          status: response.status,
          statusText: response.statusText,
          url: response.url,
          preview: text.substring(0, 200),
        })
        error = { 
          error: response.status === 404 
            ? "Brand audit service not found. Please check server configuration." 
            : "Failed to start brand audit. Please try again later." 
        }
      }
      
      return NextResponse.json(
        { success: false, error: error.error || "Failed to start brand audit" },
        { status: response.status }
      )
    }

    const data = await response.json()
    
    return NextResponse.json(data)
  } catch (error) {
    console.error("Error starting brand audit:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}