import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import PendingAccessCheckout from "@/features/accounts/pending-access/pending-access-checkout"
import SignOutPendingAccess from "@/features/accounts/pending-access/sign-out-pending-access"
import { ExternalLink, Phone, Triangle, TriangleAlertIcon } from "lucide-react"
import Link from "next/link"

export default async function AccountsPendingAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>
}) {
  const { error } = await searchParams

  return (
    <AuthPageWrapper currentRoute={"pending-access"}>
      <div className="w-screen">
        <div className="flex flex-col gap-6">
          <div className="mx-auto flex max-w-[320px] flex-col items-center gap-2">
            <h3 className="text-2xl font-semibold">Pending Access</h3>
            {error ? (
              <Alert variant="destructive">
                <TriangleAlertIcon className="h-4 w-4" />
                <AlertTitle>Checkout failed.</AlertTitle>
                <AlertDescription>
                  Something went wrong checking you out. Book a demo or try
                  again later.
                </AlertDescription>
              </Alert>
            ) : (
              <p className="text-muted-foreground text-center text-base">
                Welcome to HeySquib! Your account has been created and is
                awaiting approval.
              </p>
            )}
          </div>
          <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4 px-4">
            <Link
              href="/accounts/pending-access/book-demo"
              className="group bg-background col-span-2 flex cursor-pointer flex-col justify-between gap-4 rounded-md border p-4 text-left transition-all duration-300 hover:shadow-sm sm:col-span-1"
            >
              <div className="flex flex-col gap-4">
                <div className="flex w-fit items-center justify-center gap-2 rounded-md border p-3">
                  <Phone className="stroke-[1.5]" />
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-md font-semibold">Book a Demo</h4>
                  <p className="text-muted-foreground text-sm">
                    Schedule a demo with our team to explore how our platform
                    can transform your business workflow and boost productivity.
                  </p>
                </div>
              </div>
              <div className="text-muted-foreground group-hover:text-foreground flex cursor-pointer items-center gap-2 group-hover:font-medium">
                <ExternalLink className="mb-[2px] h-5 w-5 stroke-[1.5]" />
                <p className="text-sm">Book Call</p>
              </div>
            </Link>
            <PendingAccessCheckout />
          </div>
          <div className="flex w-full justify-center px-4 py-4">
            <SignOutPendingAccess />
          </div>
        </div>
      </div>
    </AuthPageWrapper>
  )
}
