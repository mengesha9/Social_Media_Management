import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { updateArr } from "@/mutations/user/updateArr"

interface CheckoutButtonProps {
  onCheckoutComplete: () => void
  isLoading: boolean
}

export default function CheckoutButton({
  onCheckoutComplete,
  isLoading,
}: CheckoutButtonProps) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleCheckout = async () => {
    onCheckoutComplete()
  }

  const tempHandleCheckout = async () => {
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
      const { error } = await updateArr(4)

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
    <div className="flex w-full flex-col gap-3">
      <Button onClick={tempHandleCheckout} disabled={isLoading}>
        {isLoading ? "Checking out..." : "Checkout"}
      </Button>
    </div>
  )
}
