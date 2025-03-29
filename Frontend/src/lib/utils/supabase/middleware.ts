import { createServerClient } from "@supabase/ssr"
import { type NextRequest, NextResponse } from "next/server"

export const updateSession = async (request: NextRequest) => {
  const url = request.nextUrl.clone()
  
  // Check if this is a request after logout
  const isAfterLogout = url.searchParams.get('after_logout') === 'true'
  
  // Create a response object that we'll modify and return
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  // Create the Supabase client
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return request.cookies.get(name)?.value
        },
        set(name, value, options) {
          // Set cookie on the request
          request.cookies.set({
            name,
            value,
          })
          
          // Also set cookie on the response with full options
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name, options) {
          // Set expired cookie on the request
          request.cookies.set({
            name,
            value: "",
          })
          
          // Set expired cookie on the response with full options
          response.cookies.set({
            name,
            value: "",
            ...options,
            maxAge: 0,
          })
        },
      },
    }
  )

  // Get both the session and user data for more reliability
  const [{ data: { session } }, { data: { user } }] = await Promise.all([
    supabase.auth.getSession(),
    supabase.auth.getUser(),
  ])

  // Set a cookie that can be read by server components to know auth state
  // This helps server components avoid redirecting when the middleware has already
  // determined the auth state
  if (session && user) {
    response.cookies.set({
      name: 'squib_auth_state',
      value: 'authenticated',
      path: '/',
      maxAge: 60 * 60 * 24, // 1 day
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    })
  } else {
    response.cookies.set({
      name: 'squib_auth_state',
      value: '',
      path: '/',
      maxAge: 0,
    })
  }

  // Define authentication-related routes
  const publicRoutes = [
    "/",
    "/contact",
    "/terms",
    "/privacy",
    "/docs",
    "/docs/*",
    "/accounts/forgot-password",
    "/api/stripe/webhook",
    "/auth/callback"
  ]

  const authRoutes = [
    "/accounts/sign-in",
    "/accounts/sign-up"
  ]

  const isPublicRoute = publicRoutes.some((route) => {
    const regex = new RegExp(`^${route.replace("*", ".*")}$`)
    return regex.test(request.nextUrl.pathname)
  })

  const isAuthRoute = authRoutes.some((route) => 
    request.nextUrl.pathname === route
  )

  // Helper function to create redirect response
  const createRedirectResponse = (path: string, params: Record<string, string | boolean | number> = {}) => {
    const redirectUrl = new URL(path, request.url)
    
    // Add any additional parameters
    Object.entries(params).forEach(([key, value]) => {
      redirectUrl.searchParams.set(key, value.toString())
    })
    
    const redirectResponse = NextResponse.redirect(redirectUrl)

    // Also set the auth state cookie on redirects
    if (session && user) {
      redirectResponse.cookies.set({
        name: 'squib_auth_state',
        value: 'authenticated',
        path: '/',
        maxAge: 60 * 60 * 24, // 1 day
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
      })
    }
    
    return redirectResponse
  }
  
  // If this is after logout, allow access to auth routes directly
  if (isAfterLogout && isAuthRoute) {
    return response
  }

  // If user is authenticated and trying to access auth routes, redirect to dashboard
  if (session && isAuthRoute) {
    return createRedirectResponse("/dashboard/ai-agents")
  }

  // If not authenticated and trying to access protected route, redirect to sign in
  if (!isPublicRoute && !isAuthRoute && !session) {
    return createRedirectResponse("/accounts/sign-in")
  }

  // Handle onboarding flow only if we have a valid user
  if (user) {
    const onboardComplete = user.user_metadata?.onboard_complete === true
    
    // Redirect to onboarding if not completed yet
    if (!onboardComplete && request.nextUrl.pathname !== "/accounts/onboarding") {
      return createRedirectResponse("/accounts/onboarding", { message: true })
    }
    
    // Redirect away from onboarding if already completed
    if (onboardComplete && request.nextUrl.pathname === "/accounts/onboarding") {
      return createRedirectResponse("/dashboard/ai-agents")
    }
  }

  return response
}
