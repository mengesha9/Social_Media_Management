import { createServerClient } from "@supabase/ssr"
import { type NextRequest, NextResponse } from "next/server"

export const updateSession = async (request: NextRequest) => {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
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

  // Note: This is the old way of checking if a route is public
  // const isPublicRoute = publicRoutes.includes(request.nextUrl.pathname)

  if (!isPublicRoute && user.error) {
    console.log("redirecting to sign in", request.nextUrl.pathname)
    return NextResponse.redirect(new URL("/accounts/sign-in", request.url))
  }

  if (isCantAccessWhileLoggedIn && user.data.user) {
    console.log("redirecting to dashboard", request.nextUrl.pathname)
    return NextResponse.redirect(new URL("/dashboard/ai-agents", request.url))
  }

  // check if user needs to complete onboarding
  if (
    user.data.user &&
    user.data.user.user_metadata.onboard_complete === false &&
    request.nextUrl.pathname !== "/accounts/onboarding"
  ) {
    console.log("redirecting to onboarding")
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
    console.log("redirecting to dashboard")
    return NextResponse.redirect(new URL("/dashboard/ai-agents", request.url))
  }

  return response
}
