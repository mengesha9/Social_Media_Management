"use client"

import { Suspense } from "react"
import ResetPasswordContent from "@/features/auth/components/reset-password-content"

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center">
      <div className="w-full max-w-md space-y-8 px-4 py-8">
        <h1 className="text-2xl font-bold tracking-tight text-center">
          Reset Your Password
        </h1>
        <Suspense fallback={<div>Loading...</div>}>
          <ResetPasswordContent />
        </Suspense>
      </div>
    </div>
  )
}
