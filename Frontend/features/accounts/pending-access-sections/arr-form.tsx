"use client"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ONBOARDING_ACV_OPTIONS,
  ONBOARDING_ARR_OPTIONS,
  ONBOARDING_LTV_OPTIONS,
  ONBOARDING_REFERRAL_OPTIONS,
} from "@/constants/user/onboarding-constants"
import {
  saveBusinessMetrics,
  type BusinessMetricsInput,
} from "@/fetches/user/saveBusinessMetrics"
import { businessSchema } from "@/schemas/accounts/business-schema"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"


type FormValues = z.infer<typeof businessSchema>

export default function ArrForm() {
  const form = useForm<FormValues>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      arr: undefined,
      acv: undefined,
      ltv: undefined,
      referralSource: undefined,
    },
  })

  const onSubmit = async (values: FormValues) => {
    try {
      // Call the server action to save business metrics
      const { data, error } = await saveBusinessMetrics(
        values as BusinessMetricsInput
      )

      if (error || !data) {
        toast({
          title: "Error",
          description: error || "Failed to save business metrics",
          variant: "destructive",
        })
        return
      }

      // Force a complete page refresh to ensure data is reloaded
      // Add a timestamp to prevent caching
      window.location.href = `/accounts/pending-access?t=${Date.now()}`
    } catch (error) {
      console.error("Error submitting form:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="mt-4 mx-auto w-full max-w-2xl flex flex-col gap-4 rounded-md border bg-background p-3 sm:p-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-base sm:text-lg font-medium">Welcome to Squib</h1>
        <p className="text-xs sm:text-sm text-gray-500">
          Please provide the following business metrics to proceed:
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 sm:space-y-6">
          <FormField
            control={form.control}
            name="arr"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm sm:text-base">Annual Recurring Revenue</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={form.formState.isSubmitting}
                >
                  <FormControl>
                    <SelectTrigger className="w-full text-sm">
                      <SelectValue placeholder="Select ARR" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ONBOARDING_ARR_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage className="text-xs sm:text-sm" />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="acv"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm sm:text-base">Average Contract Value</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={form.formState.isSubmitting}
                >
                  <FormControl>
                    <SelectTrigger className="w-full text-sm">
                      <SelectValue placeholder="Select ACV" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ONBOARDING_ACV_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage className="text-xs sm:text-sm" />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="ltv"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm sm:text-base">Customer Lifetime Value</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={form.formState.isSubmitting}
                >
                  <FormControl>
                    <SelectTrigger className="w-full text-sm">
                      <SelectValue placeholder="Select LTV" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ONBOARDING_LTV_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage className="text-xs sm:text-sm" />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="referralSource"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm sm:text-base">How did you hear about us?</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={form.formState.isSubmitting}
                >
                  <FormControl>
                    <SelectTrigger className="w-full text-sm">
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ONBOARDING_REFERRAL_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage className="text-xs sm:text-sm" />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            disabled={form.formState.isSubmitting || !form.formState.isDirty}
            className="w-full mt-2 py-2"
          >
            {form.formState.isSubmitting ? "Saving..." : "Continue"}
          </Button>
        </form>
      </Form>
    </div>
  )
}