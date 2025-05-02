import { ArrowUpRightIcon, PhoneIcon } from "@heroicons/react/24/outline"
import Link from "next/link"

export default function DemoAppointment() {
  return (
    <div className="mt-12 flex w-full flex-col gap-4 rounded-md border border-gray-200 bg-white p-4">
      <div className="flex w-fit items-center justify-between rounded-md border border-gray-200 p-2">
        <PhoneIcon className="h-6 w-6 text-gray-800" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-medium">Book a Call</h1>
        <p className="text-sm text-gray-500">Let&apos;s talk shop</p>
      </div>
      <div className="group flex items-center gap-2">
        <div className="flex rounded-md border border-gray-200 p-1 group-hover:bg-gray-50">
          <ArrowUpRightIcon className="h-2 w-2 text-gray-800" />
        </div>
        <Link
          href="https://cal.com/team/squib/demo"
          className="text-sm text-gray-500 group-hover:text-gray-800"
          target="_blank"
        >
          Book Now
        </Link>
      </div>
    </div>
  )
}
