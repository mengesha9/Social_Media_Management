import { Loader2Icon } from "lucide-react"
import React from "react"

export default function loading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Email Verification
        </h1>
        <div className="text-center">
          <div className="bg-secondary mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border">
            <Loader2Icon className="text-muted-foreground h-6 w-6 animate-spin" />
          </div>
          <p className="text-muted-foreground mb-4">Verifying your email...</p>
        </div>

        {/* <VerifyContent token={token} type={type} /> */}
      </div>
    </div>
  )
}
