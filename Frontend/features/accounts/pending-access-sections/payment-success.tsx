import { CheckCircle } from "lucide-react"

export default function PaymentSuccess() {
  return (
    <div className="mx-auto grid max-w-xl grid-cols-2 gap-4">
      <div className="col-span-2 flex flex-col items-center gap-4 rounded-md border border-gray-200 bg-white p-4">
        <div className="flex w-fit items-center justify-center gap-2 rounded-md border border-gray-200 p-3">
          <CheckCircle className="h-5 w-5 stroke-[1.5]" />
        </div>
        <div className="flex flex-col items-center gap-1">
          <h4 className="text-md font-semibold">Payment Successful</h4>
          <p className="text-center text-sm text-gray-500">
            Thank you for your purchase! We&apos;ll be redirecting you to the
            curation process shortly.
          </p>
        </div>
      </div>
    </div>
  )
}
