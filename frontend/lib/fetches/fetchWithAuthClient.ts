"use client"

// !! ONLY FOR CLIENT SIDE FETCHES !!

import { createClient } from "@/lib/supabase/client"

export const fetchWithAuthClient = async (
  input: RequestInfo | URL,
  init?: RequestInit
) => {
  const supabase = createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    throw new Error("User not logged in")
  }

  if (!session.access_token) {
    throw new Error("No active session")
  }

  const apiBaseUrl = process.env.NEXT_PUBLIC_GO_API_URL

  // Determine if the request is going to our API
  const isApiRequest = input.toString().startsWith(apiBaseUrl!)

  if (!isApiRequest) {
    return fetch(input, init)
  }

  const headers = new Headers(init?.headers || {})
  headers.set("Authorization", `Bearer ${session.access_token}`)

  return fetch(input, {
    ...init,
    headers,
  })
}
