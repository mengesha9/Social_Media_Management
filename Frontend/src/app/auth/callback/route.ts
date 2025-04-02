import { createClient } from '@/lib/utils/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  console.log('Auth callback route called with code present:', !!code)

  if (code) {
    const supabase = await createClient()
    
    // Exchange the code for a session
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (error) {
      console.error('Error exchanging code for session:', error)
      return NextResponse.redirect(new URL('/accounts/sign-in?error=auth', request.url))
    }

    // Check onboarding status
    if (data?.user) {
      console.log('User authenticated:', data.user.id)
      const onboardComplete = data.user.user_metadata?.onboard_complete === true
      
      if (!onboardComplete) {
        console.log('Redirecting to onboarding from callback')
        return NextResponse.redirect(new URL('/accounts/onboarding', request.url))
      }
    }
  }

  // URL to redirect to after sign in process completes
  console.log('Redirect to dashboard from callback')
  return NextResponse.redirect(new URL('/dashboard/ai-agents', request.url))
} 