"use client"

import { EnvelopeIcon } from "@heroicons/react/24/outline"
import { createClient } from "@/lib/supabase/client"
import { updateArr } from "@/mutations/user/updateArr"

export default function KeepInTouch() {
  const handleCheckout = async () => {
    try {
      // Set the pending_access value to 3 in Supabase
      const supabase = createClient()

      // First get the current user
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        console.error("No user found")
        return
      }

      // Update the user's pending_access value
      const { error } = await updateArr(3)

      if (error) {
        console.error("Error updating user:", error)
        return
      }

      // Force reload the page to show the new state
      window.location.href = window.location.href
    } catch (error) {
      console.error("Error during checkout:", error)
    }
  }

  return (
    <div className="mt-4 flex w-full flex-col gap-4 rounded-md border border-gray-200 bg-white p-4">
      <div className="flex w-fit items-center justify-between rounded-md border border-gray-200 p-2">
        <EnvelopeIcon className="h-6 w-6 text-gray-800" />
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-medium">We'll Keep in Touch</h1>
        <p className="text-sm text-gray-500">
          Thank you for your interest in Squib
        </p>
      </div>

      <button
        onClick={handleCheckout}
        className="checkout-button w-full cursor-pointer rounded-md bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-blue-700"
      >
        Or checkout now
      </button>
    </div>
  )
}
