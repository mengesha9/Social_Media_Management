import { ExternalLink, Phone } from "lucide-react"
import SignOutPendingAccess from "./sign-out-pending-access"
import Link from "next/link"
import PendingAccessCheckout from "./pending-access-checkout"

export default function PendingAccess() {
  return (
    <div className="w-screen">
      <div className="flex flex-col gap-6">
        <div className="mx-auto flex max-w-[320px] flex-col items-center gap-2">
          <h3 className="text-2xl font-semibold">Pending Access</h3>
          <p className="text-center text-base text-gray-500">
            Welcome to HeySquib! Your account has been created and is awaiting
            approval.
          </p>
        </div>
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4 px-4">
          <Link
            href="/accounts/pending-access/book-demo"
            className="group animate-content-up-1 col-span-2 flex cursor-pointer flex-col justify-between gap-4 rounded-md border border-gray-200 bg-white p-4 text-left transition-all duration-300 hover:shadow-sm sm:col-span-1"
          >
            <div className="flex flex-col gap-4">
              <div className="flex w-fit items-center justify-center gap-2 rounded-md border border-gray-200 p-3">
                <Phone className="stroke-[1.5]" />
              </div>
              <div className="flex flex-col gap-1">
                <h4 className="text-md font-semibold">Book a Demo</h4>
                <p className="text-sm text-gray-500">
                  Schedule a demo with our team to explore how our platform can
                  transform your business workflow and boost productivity.
                </p>
              </div>
            </div>
            <div className="flex cursor-pointer items-center gap-2 text-gray-600 group-hover:font-medium group-hover:text-gray-900">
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
  )
}
