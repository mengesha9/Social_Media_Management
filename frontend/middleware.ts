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
  const publicRoutes = ["", "contact", "terms", "privacy", "blog", "docs"]

  // only signed out can access these routes
  const signedOutRoutes = [
    "/accounts/sign-in",
    "/accounts/sign-up",
    "/accounts/forgot-password",
  ]

  // if the route is public, allow access

  if (publicRoutes.includes(request.nextUrl.pathname.split("/")[1] || "")) {
    return response
  }

  // if it is an api route, allow access only for authenticated users
  if (request.nextUrl.pathname.startsWith("/api/")) {
    if (user.data.user === null) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    return response
  }

  if (user.data.user === null) {
    if (signedOutRoutes.includes(request.nextUrl.pathname)) {
      return response
    }
    return NextResponse.redirect(
      new URL("/accounts/sign-in?redirectTo=" + request.url, request.url)
    )
  } else {
    // if (
    //   user.data.user?.email?.endsWith("@heysquib.com") &&
    //   user.data.user.user_metadata.email_verified === true
    // ) {
    //   return response
    // }

    const pendingAccess = parseInt(user.data.user.user_metadata.pending_access)

    // user is signed in and isnt on a public route, so first, lets check metadata
    if (pendingAccess === 0) {
      if (!request.nextUrl.pathname.startsWith("/onboarding/checkout")) {
        return NextResponse.redirect(
          new URL("/onboarding/checkout", request.url)
        )
      } else {
        return response
      }
    }
    if (pendingAccess === 1) {
      if (!request.nextUrl.pathname.startsWith("/onboarding/research")) {
        return NextResponse.redirect(
          new URL("/onboarding/research", request.url)
        )
      } else {
        return response
      }
    }
    if (pendingAccess === 2) {
      if (!request.nextUrl.pathname.startsWith("/onboarding/curation")) {
        return NextResponse.redirect(
          new URL("/onboarding/curation", request.url)
        )
      } else {
        return response
      }
    }
    if (pendingAccess === 3) {
      if (!request.nextUrl.pathname.startsWith("/onboarding/configure")) {
        return NextResponse.redirect(
          new URL("/onboarding/configure", request.url)
        )
      } else {
        return response
      }
    }
    if (pendingAccess === 4) {
      if (!request.nextUrl.pathname.startsWith("/dashboard")) {
        return NextResponse.redirect(
          new URL("/dashboard/overview", request.url)
        )
      } else {
        return response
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
