import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { ArrowLeft } from "lucide-react"
import { useState } from "react"

interface CheckoutButtonProps {
    onCheckoutComplete: () => void
    isLoading: boolean
}

export default function CheckoutButton({ onCheckoutComplete, isLoading }: CheckoutButtonProps) {
    const [isSwitchingState, setIsSwitchingState] = useState(false)
    
    const handleCheckout = async () => {
        onCheckoutComplete()
    }

    const handleGoBack = async () => {
        try {
            setIsSwitchingState(true)
            // Go back to state 1 (keep in touch)
            const supabase = createClient()
            await supabase.auth.updateUser({
                data: {
                    pending_access: 1
                }
            })
            
            // Reload the page to show the new state
            window.location.href = window.location.href
        } catch (error) {
            console.error("Error going back:", error)
        } finally {
            setIsSwitchingState(false)
        }
    }

    return (
        <div className="flex flex-col w-full gap-3">
            <Button onClick={handleCheckout} disabled={isLoading || isSwitchingState}>
                {isLoading ? "Checking out..." : "Checkout"}
            </Button>
            
            <Button 
                variant="outline" 
                onClick={handleGoBack} 
                disabled={isSwitchingState}
                className="flex items-center gap-2"
            >
                <ArrowLeft className="h-4 w-4" />
                Back
            </Button>
        </div>
    )
}
