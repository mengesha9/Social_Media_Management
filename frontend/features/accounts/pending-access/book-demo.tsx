import React from "react"
import SignOutPendingAccess from "./sign-out-pending-access"
import DemoAppointment from "../pending-access-sections/demo-appointment"
import Link from "next/link"
import { ArrowLeftIcon } from "lucide-react"

export default function BookDemo() {
  return (
    <div className="w-screen">
      <div className="flex flex-col gap-6">
        <div className="mx-auto flex max-w-[320px] flex-col items-center gap-2">
          <h3 className="text-2xl font-semibold">Pending Access</h3>
          <p className="text-muted-foreground text-center text-base">
            Welcome to Persona by Squib! Your account has been created and is
            awaiting approval.
          </p>
        </div>
        <div className="flex h-fit flex-col">
          <Link
            href="/accounts/pending-access"
            className="mr-auto flex items-center gap-2"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Back2
          </Link>

          <DemoAppointment />
        </div>
        <div className="flex w-full justify-center px-4 py-4">
          <SignOutPendingAccess />
        </div>
      </div>
    </div>
  )
}
