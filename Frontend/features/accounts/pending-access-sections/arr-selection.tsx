"use client"

import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { useState } from "react"
import { useRouter } from "next/navigation"

export default function ArrSelection() {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  
  const handleSelection = async (isHighRevenue: boolean) => {
    setIsLoading(true)
    try {
      const supabase = createClient()
      
      // Update the user's pending_access value based on their selection
      // 1 = Keep in Touch (ARR < $250k)
      // 2 = Book Demo (ARR >= $250k)
      const pendingAccessValue = isHighRevenue ? 2 : 1
      
      const { error } = await supabase.auth.updateUser({
        data: { 
          pending_access: pendingAccessValue 
        }
      })
      
      if (error) {
        console.error("Error updating user:", error)
        return
      }
      
      // Refresh the page to show the appropriate content
      router.refresh()
    } catch (error) {
      console.error("Error handling selection:", error)
    } finally {
      setIsLoading(false)
    }
  }
  
  return (
    <div className="mt-4 flex w-full flex-col gap-4 rounded-md border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-medium">Welcome to Squib</h1>
        <p className="text-sm text-gray-500">Please select your annual recurring revenue (ARR) range to proceed:</p>
      </div>
      
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Button 
          variant="outline"
          onClick={() => handleSelection(false)}
          disabled={isLoading}
          className="p-6"
        >
          ARR Below $250K
        </Button>
        
        <Button 
          onClick={() => handleSelection(true)}
          disabled={isLoading}
          className="p-6"
        >
          ARR $250K or Above
        </Button>
      </div>
    </div>
  )
} 