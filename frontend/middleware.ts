import { createServerClient } from "@supabase/ssr"
import { type NextRequest, NextResponse } from "next/server"

const logConfig = {
  // set this in dev if weirdness is happening
  logEverything: false,
  // can disable this if ur getting log spam
  logRedirects: process.env.NODE_ENV === "development",
}

const redirectLog = (message: string, request: NextRequest) => {
  if (logConfig.logRedirects || logConfig.logEverything) {
    console.log("[Middleware] " + message + " - Accessing: " + request.nextUrl.pathname)
  }
}

const fullLog = (message: string, request: NextRequest) => {
  if (logConfig.logEverything) {
    console.log("[Middleware] " + message + " - Accessing: " + request.nextUrl.pathname)
  }
}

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
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  let user
  try {
    user = await supabase.auth.getUser()
  } catch (error) {
    console.error("[Middleware] Auth check failed:", error)
    // Treat auth failures as unauthenticated
    user = { data: { user: null }, error }
  }

  // signed in and out can access no matter what
  const publicRoutes = [
    "",
    "contact",
    "terms",
    "privacy",
    "blog",
    "docs",
    "about",
    "pricing",
    "brand-audit",
    "pricing-new",
    "review",
    "join-organization",
  ]

  // only signed out can access these routes
  const signedOutRoutes = [
    "/accounts/sign-in",
    "/accounts/sign-up",
    "/accounts/forgot-password",
    "/accounts/accept-team-invite",
  ]

  // if the route is public, allow access

  if (
    publicRoutes.includes(request.nextUrl.pathname.split("/")[1] || "") ||
    request.nextUrl.pathname.startsWith("/accounts/join-organization")
  ) {
    redirectLog("public route, letting through", request)

    return response
  }

  // if it is an api route, allow access only for authenticated users
  if (request.nextUrl.pathname.startsWith("/api/")) {
    // Allow public API routes
    if (
      request.nextUrl.pathname.startsWith("/api/get-ip") ||
      request.nextUrl.pathname.startsWith("/api/brand-audit/") ||
      request.nextUrl.pathname.startsWith("/api/flowglad/pricing")
    ) {
      fullLog("public api route, letting through", request)
      return response
    }
    if (request.nextUrl.pathname.startsWith("/api/review/")) {
      const segments = request.nextUrl.pathname.split("/")
      const section = segments[3] // /api/review/{section}
      if (section && section !== "agent" && section !== "links") {
        fullLog("public review api route, letting through", request)
        return response
      }
    }
    if (user.data.user === null) {
      redirectLog("api route, user not signed in, returning 401", request)

      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    fullLog("api route, letting through", request)
    return response
  }

  // Skip PostHog routes
  if (request.nextUrl.pathname.startsWith("/ingest/")) {
    fullLog("skipping posthog route, letting through", request)
    return NextResponse.next()
  }

  if (user.data.user === null) {
    if (signedOutRoutes.includes(request.nextUrl.pathname)) {
      fullLog("signed out route, letting through", request)
      return response
    }
    redirectLog("signed out route but user signed in, redirecting to sign in", request)
    return NextResponse.redirect(
      new URL("/accounts/sign-in?redirectTo=" + request.url, request.url),
    )
  } else {
    // user is signed in
    if (
      user.data.user?.email?.endsWith("@heysquib.com") &&
      user.data.user?.user_metadata?.we_verified_email === true
    ) {
      fullLog("Admin user, letting through", request)
      return response
    }
    if (
      request.nextUrl.pathname.startsWith("/dashboard") &&
      !request.nextUrl.pathname.startsWith("/dashboard/create-organization") &&
      !request.nextUrl.pathname.startsWith("/dashboard/settings/subscription/agency-upgrade") &&
      user.data.user?.user_metadata?.is_agency &&
      !user.data.user?.user_metadata?.agency_id
    ) {
      redirectLog(
        "user is an agency but has no organization, redirecting to create organization",
        request,
      )
      return NextResponse.redirect(new URL("/dashboard/create-organization", request.url))
    }
  }
  fullLog("Base case, letting through", request)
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
     * - sitemap.xml
     * - robots.txt
     * - ingest
     */
    "/((?!_next/static|_next/image|favicon.ico|public|auth|sitemap\\.xml|robots\\.txt|manifest\\.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ingest)$).*)",
  ],
}
