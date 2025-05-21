import { Button } from "@/components/ui/button"

interface CheckoutButtonProps {
    onCheckoutComplete: () => void
    isLoading: boolean
}

export default function CheckoutButton({ onCheckoutComplete, isLoading }: CheckoutButtonProps) {
    const handleCheckout = async () => {
        onCheckoutComplete()
    }

    return <Button onClick={handleCheckout} disabled={isLoading}>{isLoading ? "Checking out..." : "Checkout"}</Button>
}
