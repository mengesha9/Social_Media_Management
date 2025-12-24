"use client"

import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"
import { useBilling } from "@flowglad/react"
import { Plus } from "lucide-react"
import { useState } from "react"

export default function AddBucketButton() {
  const { catalog, createCheckoutSession } = useBilling()
  const [isLoading, setIsLoading] = useState(false)

  const handleAddBucket = async () => {
    try {
      setIsLoading(true)
      if (!createCheckoutSession) {
        throw new Error("createCheckoutSession is not available")
      }

      // Find the agency plan product
      const agencyProduct = catalog?.products?.find((product) =>
        product.name.toLowerCase().includes("agency"),
      )

      if (!agencyProduct) {
        throw new Error("Agency plan not found")
      }

      const successUrl = `${window.location.origin}/dashboard/overview?checkout=success`
      const cancelUrl = `${window.location.origin}/dashboard/overview?error=cancel`

      createCheckoutSession({
        priceId: agencyProduct.defaultPrice.id,
        quantity: 1,
        successUrl,
        cancelUrl,
        autoRedirect: true,
        type: "product",
        outputMetadata: { plan: "agency_monthly" },
      })
    } catch (error) {
      console.error("error in handleAddBucket", error)
      toast({
        title: "Failed to start checkout",
        description: error instanceof Error ? error.message : "Please try again later",
        variant: "destructive",
      })
      setIsLoading(false)
    }
  }

  return (
    <Button onClick={handleAddBucket} loading={isLoading} size="sm" variant="primary">
      <Plus className="mr-2 h-4 w-4" />
      Add New Bucket
    </Button>
  )
}
