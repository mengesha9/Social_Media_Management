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

  // signed in and out can access no matter what
  const publicRoutes = ["/", "/contact", "/terms", "/privacy", "/blog"]

  // only signed out can access these routes
  const signedOutRoutes = [
    "/accounts/sign-in",
    "/accounts/sign-up",
    "/accounts/forgot-password",
  ]

  if (publicRoutes.includes(request.nextUrl.pathname)) {
    return response
  }

  if (signedOutRoutes.includes(request.nextUrl.pathname)) {
    if (user.data.user) {
      return NextResponse.redirect(new URL("/dashboard/agents", request.url))
    }
    return response
  }

  // dashboard route:
  if (request.nextUrl.pathname.startsWith("/dashboard")) {
    if (!user.data.user) {
      return NextResponse.redirect(new URL("/accounts/sign-in", request.url))
    }
    if (user.data.user.user_metadata.pending_access === 0) {
      return NextResponse.redirect(
        new URL("/accounts/pending-access", request.url)
      )
    }
    if (user.data.user.user_metadata.pending_access === 1) {
      return NextResponse.redirect(new URL("/onboarding/research", request.url))
    }
    if (user.data.user.user_metadata.pending_access === 2) {
      return NextResponse.redirect(new URL("/onboarding/curation", request.url))
    }

    return response
  }

  if (request.nextUrl.pathname.startsWith("/onboarding")) {
    if (!user.data.user) {
      return NextResponse.redirect(new URL("/accounts/sign-in", request.url))
    }
    if (user.data.user.user_metadata.pending_access === 0) {
      return NextResponse.redirect(
        new URL("/accounts/pending-access", request.url)
      )
    }
    if (
      user.data.user.user_metadata.pending_access === 1 &&
      request.nextUrl.pathname !== "/onboarding/research"
    ) {
      return NextResponse.redirect(new URL("/onboarding/research", request.url))
    }
    if (
      user.data.user.user_metadata.pending_access === 2 &&
      request.nextUrl.pathname !== "/onboarding/curation"
    ) {
      return NextResponse.redirect(new URL("/onboarding/curation", request.url))
    }

    return response
  }

  if (request.nextUrl.pathname == "/accounts/pending-access") {
    if (!user.data.user) {
      return NextResponse.redirect(new URL("/accounts/sign-in", request.url))
    } else {
      if (user.data.user.user_metadata.pending_access === 1) {
        return NextResponse.redirect(
          new URL("/onboarding/research", request.url)
        )
      } else if (user.data.user.user_metadata.pending_access === 2) {
        return NextResponse.redirect(
          new URL("/onboarding/curation", request.url)
        )
      } else if (user.data.user.user_metadata.pending_access === 3) {
        // return NextResponse.redirect(new URL("/onboarding/research", request.url))
      } else if (user.data.user.user_metadata.pending_access === 4) {
        return NextResponse.redirect(
          new URL("/dashboard/overview", request.url)
        )
      }
    }
  }

  if (request.nextUrl.pathname.startsWith("/admin")) {
    if (!user.data.user) {
      return NextResponse.redirect(new URL("/", request.url))
    } else {
      if (user.data.user.email !== "admin@heysquib.com") {
        return NextResponse.redirect(
          new URL("/dashboard/overview", request.url)
        )
      }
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
    "/((?!_next/static|_next/image|favicon.ico|public|auth|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
