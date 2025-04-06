/**
 * Email Verification Page
 *
 * This page handles the email verification process after a user clicks the verification link.
 * It verifies the token from the URL against the user's ID and provides appropriate feedback.
 */

import { Suspense } from "react"
import VerifyContent from "@/features/auth/components/verify-content"

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token: string }>
}) {
  const { token } = await searchParams
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-8 shadow-md dark:border-gray-700 dark:bg-gray-800">
        <h1 className="mb-6 text-center text-2xl font-bold text-gray-900 dark:text-white">
          Email Verification
        </h1>
        <Suspense
          fallback={
            <div className="text-center">
              <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600 mx-auto"></div>
              <p className="text-gray-600 dark:text-gray-300">
                Loading verification...
              </p>
            </div>
          }
        >
          <VerifyContent token={token} />
        </Suspense>
      </div>
    </div>
  )
}
