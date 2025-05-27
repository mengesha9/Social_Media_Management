/**
 * Payment Redirect Page
 *
 * This page handles the payment redirect flow and user verification.
 */

import PaymentContent from "@/features/accounts/payment-verification/payment-content"

export default function Page({
  searchParams,
}: {
  searchParams: { userId?: string }
}) {
  const userId = searchParams.userId
  return <PaymentContent userId={userId} />
} 