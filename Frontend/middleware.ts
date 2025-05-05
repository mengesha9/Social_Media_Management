import { createServerClient } from "@supabase/ssr"
import { type NextRequest, NextResponse } from "next/server"

export async function middleware(request: NextRequest) {
  // Basic headers setup
  const requestHeaders = new Headers(request.headers)
  const url = new URL(request.url)
  requestHeaders.set("X-App-Url", `${url.protocol}//${url.host}`)

  // Create initial response
  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

  // Initialize Supabase client
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          response = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // This will refresh session if expired - required for Server Components
  // https://supabase.com/docs/guides/auth/server-side/nextjs
  const user = await supabase.auth.getUser()

  // Simple public routes that don't require authentication
  const publicRoutes = [
    "/",
    "/contact",
    "/terms",
    "/privacy",
    "/docs",
    "/docs/*",
    "/accounts/sign-in",
    "/accounts/sign-up",
    "/accounts/forgot-password",
  ]

  // Auth routes that users can't access when logged in
  const cantAccessWhileLoggedIn = [
    "/accounts/sign-in",
    "/accounts/sign-up",
    "/accounts/forgot-password",
  ]

  // Special paths
  const isOnPendingAccess =
    request.nextUrl.pathname === "/accounts/pending-access"
  const isOnOnboarding = request.nextUrl.pathname === "/accounts/onboarding"
  const isOnSignOut = request.nextUrl.pathname === "/accounts/sign-out"

  // Check if the path is a public route
  const isPublicRoute = publicRoutes.some((route) => {
    const regex = new RegExp(`^${route.replace("*", ".*")}$`)
    return regex.test(request.nextUrl.pathname)
  })

  // Check if the path is in cantAccessWhileLoggedIn
  const isCantAccessWhileLoggedIn = cantAccessWhileLoggedIn.some((route) => {
    const regex = new RegExp(`^${route.replace("*", ".*")}$`)
    return regex.test(request.nextUrl.pathname)
  })

  // Basic authentication check: redirect to login if trying to access protected route
  if (!isPublicRoute && !user.data.user) {
    return NextResponse.redirect(new URL("/accounts/sign-in", request.url))
  }

  // Handle authenticated users
  if (user.data.user && !isOnSignOut) {
    try {
      // Check if user is pending
      const { data: userData } = await supabase
        .from("users")
        .select("is_pending")
        .eq("id", user.data.user.id)
        .single()

      // Check if user is pending
      const isPendingUser = userData?.is_pending === true
      // Check if user needs to complete onboarding
      const needsOnboarding =
        user.data.user.user_metadata?.onboard_complete === false

      if (isPendingUser) {
        // If the user is pending and is not on a public route, redirect to pending-access page
        if (!isPublicRoute && !isOnPendingAccess) {
          return NextResponse.redirect(
            new URL("/accounts/pending-access", request.url)
          )
        }

        // If the user is pending and is on a page that they can't access while logged in or on onboarding page, redirect to pending-access page
        if (isCantAccessWhileLoggedIn || isOnOnboarding) {
          return NextResponse.redirect(
            new URL("/accounts/pending-access", request.url)
          )
        }
      } else if (!isPendingUser) {
        if (needsOnboarding) {
          // If the user is not pending and is not finished onboarding, redirect to onboarding page
          if (!isOnOnboarding) {
            return NextResponse.redirect(
              new URL("/accounts/onboarding", request.url)
            )
          }
        } else if (!needsOnboarding) {
          // If the user is not pending and is on a page that they can't access while logged in, on onboarding page, or on pending-access page, redirect to dashboard
          if (
            isOnOnboarding ||
            isOnPendingAccess ||
            isCantAccessWhileLoggedIn
          ) {
            return NextResponse.redirect(
              new URL("/dashboard/agents", request.url)
            )
          }
        }
      }
    } catch (error) {
      console.error("Error in middleware:", error)
      // Continue with the request even if there's an error
    }
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (public directory)
     * - Authentication pages
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     */
    "/((?!_next/static|_next/image|favicon.ico|public|auth|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
