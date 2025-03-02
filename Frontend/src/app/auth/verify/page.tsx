"use client"

import { Card } from "@/components/ui/card"
import { createClient } from "@/lib/utils/supabase/client"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { eq } from "drizzle-orm"
import { User } from "@supabase/supabase-js"

export default function VerifyPage() {
  const router = useRouter()
  const [verificationStatus, setVerificationStatus] = useState<'loading' | 'success' | 'error'>('loading')

  useEffect(() => {
    const verifyEmail = async () => {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        
        if (!user) {
          setVerificationStatus('error')
          return
        }
   
        // Get token from URL
        const urlParams = new URLSearchParams(window.location.search)
        const token = urlParams.get('token')
        
        if (token && token === user.id) {
          // Update user in database using API route with Drizzle
          const response = await fetch('/api/auth/verify-email', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              userId: user.id
            })
          });

          if (!response.ok) {
            throw new Error('Failed to verify email in database')
          }
          
          // Also update user metadata in Supabase
               const updateUserVerified = (user:User) => { db.update(usersTable).set({ 
                emailVerified: true,
               }).where(eq(usersTable.id, user.id))
              }
              updateUserVerified(user)
              
          
          setVerificationStatus('success')
          // Redirect to dashboard after 3 seconds
          setTimeout(() => router.push('/dashboard/ai-agents'), 3000)
        } else {
          setVerificationStatus('error')
        }
      } catch (error) {
        console.error('Verification error:', error)
        setVerificationStatus('error')
      }
    }

    verifyEmail()
  }, [router])

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Card className="p-6 max-w-md w-full text-center">
        <h1 className="text-2xl font-bold mb-4">Email Verification</h1>
        
        {verificationStatus === 'loading' && (
          <p>Verifying your email...</p>
        )}
        
        {verificationStatus === 'success' && (
          <div>
            <p className="text-green-600 mb-2">✓ Email verified successfully!</p>
            <p className="text-sm text-gray-500">Redirecting to dashboard...</p>
          </div>
        )}
        
        {verificationStatus === 'error' && (
          <p className="text-red-600">
            There was an error verifying your email. Please try again or contact support.
          </p>
        )}
      </Card>
    </div>
  )
} 