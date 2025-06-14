import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import DemoAppointment from "@/features/accounts/pending-access-sections/demo-appointment"
import SignOutPendingAccess from "@/features/accounts/pending-access/sign-out-pending-access"
import React from "react"

export default function page() {
  return (
    <AuthPageWrapper
      backHref="/accounts/pending-access"
      currentRoute={"pending-access"}
    >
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
            <DemoAppointment />
          </div>
          <div className="flex w-full justify-center px-4 pb-4">
            <SignOutPendingAccess />
          </div>
        </div>
      </div>
    </AuthPageWrapper>
  )
}
