"use client"

import { Button } from "@/components/ui/button"
import { EnvelopeIcon } from "@heroicons/react/24/outline"

export default function KeepInTouch({
  onCheckout,
}: {
  onCheckout: () => void
}) {
  const handleCheckout = async () => {
    onCheckout()
  }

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

      <Button onClick={handleCheckout}>Checkout Now</Button>
    </div>
  )
}

/**
 * The `handleCheckout` function updates a user's pending_access value in Supabase to 3 and then
 * reloads the page to reflect the changes.
 * @returns The `handleCheckout` function is returning a Promise since it is an async function. The
 * function will return either the result of the successful execution or an error if an exception
 * occurs during the checkout process.
 */

// const handleCheckout = async () => {
//   try {
//     // Set the pending_access value to 3 in Supabase
//     const supabase = createClient()

//     // First get the current user
//     const { data: userData } = await supabase.auth.getUser()
//     if (!userData?.user) {
//       console.error("No user found")
//       return
//     }

//     // Update the user's pending_access value
//     const { error } = await updateArr(3)

//     if (error) {
//       console.error("Error updating user:", error)
//       return
//     }

//     // Force reload the page to show the new state
//     window.location.href = window.location.href
//   } catch (error) {
//     console.error("Error during checkout:", error)
//   }
// }
