"use client"

import { Card } from "@/components/ui/card"
import { createClient } from "@/lib/utils/supabase/client"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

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
          // Update user metadata to mark email as verified

          const { error } = await supabase.auth.updateUser({
            data: { 
              email_verified: true,
              email_verified_at: new Date().toISOString()
            }
          })
          if (error) {
            console.error('Error updating user:', error)
            setVerificationStatus('error')
            return
          }
          
          setVerificationStatus('success')
          // Redirect to dashboard after 3 seconds
          setTimeout(() => router.push(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard`), 3000)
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