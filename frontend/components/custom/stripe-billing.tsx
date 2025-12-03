"use client"

import { trackError } from "@/lib/posthog-events"
import { toast } from "@/utils/toast"
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js"
import { Appearance, loadStripe, StripePaymentElementOptions } from "@stripe/stripe-js"
import { useState } from "react"

// Make sure to call loadStripe outside of a component's render to avoid
// recreating the Stripe object on every render.
// This is your test publishable API key.
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PK!)

function PaymentForm() {
  const stripe = useStripe()
  const elements = useElements()

  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!stripe || !elements) {
      // Stripe.js hasn't yet loaded.
      // Make sure to disable form submission until Stripe.js has loaded.
      return
    }

    setIsLoading(true)

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        // Redirect to subscription page after successful payment
        return_url: `${window.location.origin}/dashboard/settings/subscription/success`,
      },
    })

    // This point will only be reached if there is an immediate error when
    // confirming the payment. Otherwise, your customer will be redirected to
    // your `return_url`. For some payment methods like iDEAL, your customer will
    // be redirected to an intermediate site first to authorize the payment, then
    // redirected to the `return_url`.
    if (error.type === "card_error" || error.type === "validation_error") {
      trackError("payment_failed", error.message || "Card or validation error", {
        error_type: error.type,
        error_code: error.code,
      })
      toast({
        title: "Payment Error",
        description: error.message || "Please check your payment details and try again.",
        variant: "destructive",
      })
    } else {
      trackError("payment_failed", error.message || "Unexpected payment error", {
        error_type: error.type,
        error_code: error.code,
      })
      toast({
        title: "Error",
        description: error.message || "An unexpected error occurred.",
        variant: "destructive",
      })
    }

    setIsLoading(false)
  }

  const paymentElementOptions: StripePaymentElementOptions = {
    layout: "accordion",
  }

  return (
    <form id="payment-form" onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement id="payment-element" options={paymentElementOptions} />
      <button
        disabled={isLoading || !stripe || !elements}
        id="submit"
        className="bg-primary text-primary-foreground hover:bg-primary/90 w-full rounded-md px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span id="button-text">
          {isLoading ? (
            <div className="flex items-center justify-center">
              <div className="mr-2 h-4 w-4 animate-spin rounded-full border-b-2 border-white"></div>
              Processing...
            </div>
          ) : (
            "Complete Payment"
          )}
        </span>
      </button>
    </form>
  )
}

export default function CheckoutForm({ clientSecret }: { clientSecret: string }) {
  const appearance: Appearance = {
    theme: "stripe",
  }
  return (
    <Elements stripe={stripePromise} options={{ appearance, clientSecret }}>
      <PaymentForm />
    </Elements>
  )
}
// const {data, error} = await fetch("/api/stripe/create-subscription", {
//     method: "POST",
//     headers: {
//       "Content-Type": "application/json",
//     },
//   })

//   if (error) {
//     return toast({
//       title: "Error",
//       description: error.message,
//       variant: "destructive",
//     })
//   }

//   toast({
//     title: "Subscription Created",
//     description: data.message,
//     variant: "default",
//   })
