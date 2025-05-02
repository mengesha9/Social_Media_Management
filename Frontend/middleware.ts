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

  // This will refresh session if expired - required for Server Components
  // https://supabase.com/docs/guides/auth/server-side/nextjs
  const user = await supabase.auth.getUser()

  // public routes that don't require authentication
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
    "/accounts/pending-access",
  ]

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

  // Check if we are in the forgot-password flow
  const isForgotPasswordFlow = request.nextUrl.pathname === "/accounts/forgot-password"
  
  // Get URL parameters to check if we're in the verification or reset phase
  const searchParams = request.nextUrl.searchParams
  const isVerification = searchParams.get('verification') === 'true'
  const hasEmail = searchParams.has('email')
  
  // Determine if we should allow access to forgot-password even when logged in
  // This is needed for the verification and reset steps which require an active session
  const allowForgotPasswordWithSession = isForgotPasswordFlow && (isVerification || hasEmail)

  // Note: This is the old way of checking if a route is public
  // const isPublicRoute = publicRoutes.includes(request.nextUrl.pathname)

  if (!isPublicRoute && user.error) {
    return NextResponse.redirect(new URL("/accounts/sign-in", request.url))
  }

  // Only redirect logged-in users away from auth pages if they're not in the forgot-password flow
  if (isCantAccessWhileLoggedIn && user.data.user && !allowForgotPasswordWithSession) {
    return NextResponse.redirect(new URL("/dashboard/agents", request.url))
  }

  // check if user needs to complete onboarding
  if (
    user.data.user &&
    user.data.user.user_metadata.onboard_complete === false &&
    request.nextUrl.pathname !== "/accounts/onboarding" &&
    !allowForgotPasswordWithSession // Don't redirect to onboarding from password reset flow
  ) {
    return NextResponse.redirect(
      new URL("/accounts/onboarding?message=true", request.url)
    )
  }
  // redirect away from onboarding if already completed
  if (
    user.data.user &&
    user.data.user.user_metadata.onboard_complete === true &&
    request.nextUrl.pathname === "/accounts/onboarding"
  ) {
    return NextResponse.redirect(new URL("/dashboard/agents", request.url))
  }

  return response
  // return NextResponse.next()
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
