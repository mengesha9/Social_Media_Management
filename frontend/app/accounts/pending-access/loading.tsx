import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import { Loader2 } from "lucide-react"

export default function Loading() {
  return (
    <AuthPageWrapper currentRoute={"pending-access"}>
      <div className="w-screen">
        <div className="flex flex-col gap-6">
          <div className="mx-auto flex max-w-[320px] flex-col items-center gap-2">
            <h3 className="text-2xl font-semibold">Pending Access</h3>
            <p className="text-muted-foreground text-center text-base">
              Welcome to Persona by Squib! Your account has been created and is
              awaiting approval.
            </p>
          </div>
          <Loader2 className="h-10 w-10 animate-spin" />
        </div>
      </div>
    </AuthPageWrapper>
  )
}
