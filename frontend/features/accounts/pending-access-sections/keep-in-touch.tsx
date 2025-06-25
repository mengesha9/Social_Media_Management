"use client"

import { EnvelopeIcon } from "@heroicons/react/24/outline"

export default function KeepInTouch() {
  return (
    <div className="mt-4 flex w-full flex-col gap-4 rounded-md border border-gray-200 bg-white p-4">
      <div className="flex w-fit items-center justify-between rounded-md border border-gray-200 p-2">
        <EnvelopeIcon className="h-6 w-6 text-gray-800" />
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-medium">We&apos;ll Keep in Touch</h1>
        <p className="text-sm text-gray-500">
          Thank you for your interest in Squib
        </p>
      </div>
    </div>
  )
}
