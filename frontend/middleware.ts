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

  const user = await supabase.auth.getUser()

  // signed in and out can access no matter what
  const publicRoutes = ["", "contact", "terms", "privacy", "blog", "docs"]

  // only signed out can access these routes
  const signedOutRoutes = ["/accounts/sign-in", "/accounts/sign-up", "/accounts/forgot-password"]

  // if the route is public, allow access

  // if (publicRoutes.includes(request.nextUrl.pathname.split("/")[1] || "")) {
  //   redirectLog("public route, letting through", request)

  //   return response
  // }

  // // if it is an api route, allow access only for authenticated users
  // if (request.nextUrl.pathname.startsWith("/api/")) {
  //   if (request.nextUrl.pathname.startsWith("/api/get-ip")) {
  //     fullLog("api route, letting through", request)
  //     return response
  //   }
  //   if (user.data.user === null) {
  //     redirectLog("api route, user not signed in, returning 401", request)

  //     return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  //   }
  //   fullLog("api route, letting through", request)
  //   return response
  // }

  // if (user.data.user === null) {
  //   if (signedOutRoutes.includes(request.nextUrl.pathname)) {
  //     fullLog("signed out route, letting through", request)
  //     return response
  //   }
  //   redirectLog("signed out route but user signed in, redirecting to sign in", request)
  //   return NextResponse.redirect(
  //     new URL("/accounts/sign-in?redirectTo=" + request.url, request.url),
  //   )
  // } else {
  //   if (
  //     user.data.user?.email?.endsWith("@heysquib.com") &&
  //     user.data.user?.user_metadata?.we_verified_email === true
  //   ) {
  //     fullLog("Admin user, letting through", request)
  //     return response
  //   }

  //   const pendingAccess = parseInt(user.data.user.user_metadata.pending_access)

  //   // user is signed in and isnt on a public route, so first, lets check metadata
  //   // if (pendingAccess === 1) {
  //   //   if (
  //   //     !request.nextUrl.pathname.startsWith("/onboarding/research") &&
  //   //     !request.nextUrl.pathname.startsWith("/build-agent/")
  //   //   ) {
  //   //     redirectLog("User has pending access 1, redirecting to research", request)
  //   //     return NextResponse.redirect(new URL("/onboarding/research", request.url))
  //   //   } else {
  //   //     fullLog("User has pending access 1, letting through", request)
  //   //     return response
  //   //   }
  //   // }
  //   // if (pendingAccess === 2) {
  //   //   if (
  //   //     !request.nextUrl.pathname.startsWith("/onboarding/curation") &&
  //   //     !request.nextUrl.pathname.startsWith("/build-agent/")
  //   //   ) {
  //   //     redirectLog("User has pending access 2, redirecting to curation", request)
  //   //     return NextResponse.redirect(new URL("/onboarding/curation", request.url))
  //   //   } else {
  //   //     fullLog("User has pending access 2, letting through", request)
  //   //     return response
  //   //   }
  //   // }
  //   // if (pendingAccess === 3) {
  //   //   if (
  //   //     !request.nextUrl.pathname.startsWith("/onboarding/configure") &&
  //   //     !request.nextUrl.pathname.startsWith("/build-agent/")
  //   //   ) {
  //   //     redirectLog("User has pending access 3, redirecting to configure", request)
  //   //     return NextResponse.redirect(new URL("/onboarding/configure", request.url))
  //   //   } else {
  //   //     fullLog("User has pending access 3, letting through", request)
  //   //     return response
  //   //   }
  //   // }
  //   // if (pendingAccess === 4) {
  //   //   if (!request.nextUrl.pathname.startsWith("/dashboard")) {
  //   //     redirectLog("User has pending access 4, redirecting to dashboard", request)
  //   //     return NextResponse.redirect(new URL("/dashboard/overview", request.url))
  //   //   } else {
  //   //     fullLog("User has pending access 4, letting through", request)
  //   //     return response
  //   //   }
  //   // }
  // }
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
     */
    "/((?!_next/static|_next/image|favicon.ico|public|auth|sitemap\\.xml|robots\\.txt|manifest\\.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
