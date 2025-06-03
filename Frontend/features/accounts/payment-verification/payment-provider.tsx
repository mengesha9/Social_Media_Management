import { buttonVariants } from "@/components/ui/button"
import { CheckIcon, X } from "lucide-react"
import Link from "next/link"
import React from "react"

interface PaymentProviderProps {
  userId: string
}

export const PaymentSuccess: React.FC<PaymentProviderProps> = ({ userId }) => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Payment Verification
        </h1>
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-green-300 bg-green-100 dark:bg-green-900">
            <CheckIcon className="h-6 w-6 text-green-600 dark:text-green-300" />
          </div>
          <p className="text-muted-foreground mb-4">
            Payment verification successful for user ID:{" "}
            <span className="font-mono">{userId}</span>
          </p>
          <Link
            className={`${buttonVariants({ variant: "primary" })} mt-4 w-full`}
            href="/dashboard/overview"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}

export const PaymentFailed: React.FC<{ error?: string }> = ({ error }) => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Payment Verification
        </h1>
        <div className="text-center">
          <div className="bg-destructive-background border-destructive-border mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border">
            <X className="text-destructive h-6 w-6" />
          </div>
          <p className="text-muted-foreground mb-4">
            {error || "User not found with the provided email or userId."}
          </p>
          <Link
            className={`${buttonVariants({ variant: "primary" })} mt-4 w-full`}
            href="/login"
          >
            Go to Login
          </Link>
        </div>
      </div>
    </div>
  )
}

// Keep the default export for backward compatibility
const PaymentProvider: React.FC<PaymentProviderProps> = PaymentSuccess
export default PaymentProvider
