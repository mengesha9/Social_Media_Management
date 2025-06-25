/**
 * Payment Redirect Page
 *
 * This page handles the payment redirect flow and user verification.
 */

import PaymentContent from "@/features/accounts/payment-verification/payment-content"

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>
}) {
  const userId = (await searchParams).userId
  return <PaymentContent userId={userId} />
}
