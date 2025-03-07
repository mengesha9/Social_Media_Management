import { createClient } from '@/lib/utils/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    const supabase = await createClient()
    
    // Exchange the code for a session
   const {error} = await supabase.auth.exchangeCodeForSession(code)

   if (error) {
    console.error('Error exchanging code for session:', error)
    return NextResponse.redirect(new URL('/error', request.url))
   }
  }

  // URL to redirect to after sign in process completes
  return NextResponse.redirect(new URL('/dashboard/ai-agents', request.url))
} 