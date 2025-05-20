"use client"

import { Button } from "@/components/ui/button"
import { 
  Form, 
  FormControl, 
  FormField, 
  FormItem, 
  FormLabel, 
  FormMessage 
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/client"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

// Define the form schema with validation
const formSchema = z.object({
  arr: z.string().refine(
    (val) => {
      // Remove commas and currency symbols
      const cleanVal = val.replace(/[$,]/g, "")
      // Check if it's a valid number
      return !isNaN(Number(cleanVal))
    },
    {
      message: "Please enter a valid annual revenue amount",
    }
  ),
})

type FormValues = z.infer<typeof formSchema>

export default function ArrForm() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()
  
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      arr: "",
    },
  })

  const onSubmit = async (values: FormValues) => {
    setIsSubmitting(true)
    try {
      // Clean the ARR value (remove commas and currency symbols)
      const cleanArr = values.arr.replace(/[$,]/g, "")
      const arrValue = Number(cleanArr)
      
      // Determine if ARR is high enough for the demo (≥ $250k)
      const isHighRevenue = arrValue >= 250000
      const pendingAccessValue = isHighRevenue ? 2 : 1
      
      // Update the user's metadata
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({
        data: { 
          pending_access: pendingAccessValue,
          arr_value: arrValue // Store the actual value for reference
        }
      })
      
      if (error) {
        console.error("Error updating user:", error)
        return
      }
      
      // Force a complete page refresh to ensure data is reloaded
      // Add a timestamp to prevent caching
      window.location.href = `/accounts/pending-access?t=${Date.now()}`
    } catch (error) {
      console.error("Error submitting form:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="mt-4 flex w-full flex-col gap-4 rounded-md border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-medium">Welcome to Squib</h1>
        <p className="text-sm text-gray-500">Please enter your annual recurring revenue (ARR) to proceed:</p>
      </div>
      
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name="arr"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Annual Recurring Revenue (ARR)</FormLabel>
                <FormControl>
                  <Input
                    placeholder="$250,000"
                    {...field}
                    disabled={isSubmitting}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          
          <Button 
            type="submit" 
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              "Continue"
            )}
          </Button>
        </form>
      </Form>
    </div>
  )
} 