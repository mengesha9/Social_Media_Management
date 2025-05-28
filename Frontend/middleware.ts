import { createServerClient } from "@supabase/ssr"
import { type NextRequest, NextResponse } from "next/server"

export async function middleware(request: NextRequest) {
  const requestHeaders = new Headers(request.headers)
  const url = new URL(request.url)
  requestHeaders.set("X-App-Url", `${url.protocol}//${url.host}`)

  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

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

  const user = await supabase.auth.getUser()

  // public routes that don't require authentication
  const publicRoutes = [
    "/",
    "/contact",
    "/terms",
    "/privacy",
    "/accounts/sign-in",
    "/accounts/sign-up",
    "/accounts/forgot-password",
    "/testing",
  ]

  // routes that can't be accessed while logged in
  const cantAccessWhileLoggedIn = [
    "/accounts/sign-in",
    "/accounts/sign-up",
    "/accounts/forgot-password",
  ]

  const isPublicRoute = publicRoutes.some((route) => {
    const regex = new RegExp(`^${route.replace("*", ".*")}$`)
    return regex.test(request.nextUrl.pathname)
  })

  const isCantAccessWhileLoggedIn = cantAccessWhileLoggedIn.some((route) => {
    const regex = new RegExp(`^${route.replace("*", ".*")}$`)
    return regex.test(request.nextUrl.pathname)
  })

  // Basic authentication check: redirect to login if trying to access protected route
  if (!isPublicRoute && !user.data.user) {
    return NextResponse.redirect(new URL("/accounts/sign-in", request.url))
  }

  // Paths
  const isOnPendingAccess =
    request.nextUrl.pathname === "/accounts/pending-access"
  const isOnOnboarding = request.nextUrl.pathname === "/accounts/onboarding"
  const isOnUpdatePassword =
    request.nextUrl.pathname === "/accounts/update-password"
  const isOnCurationPage = request.nextUrl.pathname === "/onboarding"
  const isOnDashboardPage = request.nextUrl.pathname.startsWith("/dashboard")

  // Handle authenticated users
  if (user.data.user) {
    const needsOnboarding =
      user.data.user?.user_metadata?.onboard_complete === false
    const pendingAccessStep = user.data.user?.user_metadata?.pending_access
    const needsUpdatePassword =
      user.data.user?.user_metadata?.isRegistered === false
    const needsCuration = pendingAccessStep === 5
    const needsDashboard = pendingAccessStep === 6
    const isPendingUser =
      user.data.user?.user_metadata?.pending_access < 5 &&
      user.data.user?.user_metadata?.pending_access >= 0

    try {
      // Handle redirects for authenticated users on non-public routes
      if (!isPublicRoute || isCantAccessWhileLoggedIn) {
        // Define redirect rules in order of priority
        const redirectRules = [
          {
            condition: needsUpdatePassword && !isOnUpdatePassword,
            destination: "/accounts/update-password",
          },
          {
            condition:
              isPendingUser && !isOnPendingAccess && !needsUpdatePassword,
            destination: "/accounts/pending-access",
          },
          {
            condition:
              needsCuration && !isOnCurationPage && !needsUpdatePassword,
            destination: "/onboarding",
          },
          {
            condition:
              needsOnboarding &&
              !isOnOnboarding &&
              !needsCuration &&
              !needsUpdatePassword &&
              !isPendingUser,
            destination: "/accounts/onboarding",
          },
          {
            condition: needsDashboard && !isOnDashboardPage && !isOnOnboarding,
            destination: "/dashboard/agents",
          },
        ]

        // Find first matching rule and redirect
        const redirectRule = redirectRules.find((rule) => rule.condition)
        if (redirectRule) {
          return NextResponse.redirect(
            new URL(redirectRule.destination, request.url)
          )
        }
      }
    } catch (error) {
      console.error("Error in middleware:", error)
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
     * - manifest.json
     */
    "/((?!_next/static|_next/image|favicon.ico|public|auth|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
