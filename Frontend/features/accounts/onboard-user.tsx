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
import MultipleSelect from "@/components/custom/multiple-select"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { useRouter } from "next/navigation"
import { Checkbox } from "@/components/ui/checkbox"
import {
  BrainIcon,
  DollarSignIcon,
  MessageSquareIcon,
  PlusIcon,
  TriangleAlertIcon,
  UsersIcon,
} from "lucide-react"
import { onboardingSchema } from "@/schemas/accounts/onboarding-schema"
import onboardUser from "@/mutations/user/onboardUser"
import {
  ONBOARDING_HOUR_LABEL_ARRAY,
  ONBOARDING_INDUSTRY_OPTIONS,
  ONBOARDING_SOCIAL_CHANNEL_OPTIONS,
} from "@/constants/user/onboarding-constants"
import { Input } from "@/components/ui/input"
import { useState } from "react"
import "@/styles/auth-styles.css"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

const getErrorMessage = (error: string) => {
  switch (error) {
    case "not-logged-in":
      return (
        <Alert variant="destructive" className="mb-2">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Not logged in</AlertTitle>
          <AlertDescription>Please log in to continue.</AlertDescription>
        </Alert>
      )

    case "invalid_input":
      return (
        <Alert variant="destructive" className="mb-2">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Invalid input</AlertTitle>
          <AlertDescription>
            Please check your input and try again.
          </AlertDescription>
        </Alert>
      )
    default:
      return (
        <Alert variant="destructive" className="mb-2">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Failed to onboard</AlertTitle>
          <AlertDescription>Please try again.</AlertDescription>
        </Alert>
      )
  }
}

export default function OnboardUser() {
  const [customIndustry, setCustomIndustry] = useState("")
  const [selectedHour, setSelectedHour] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const form = useForm<z.infer<typeof onboardingSchema>>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      industry: [],
      hours: 1,
      socialChannels: [],
      priorities: [],
    },
  })
  const router = useRouter()

  const industries = form.watch("industry")
  const hasOther = industries.some((ind) => ind.value === "other")

  const onSubmit = async (values: z.infer<typeof onboardingSchema>) => {
    // Check if hours is selected
    if (!selectedHour) {
      form.setError("hours", {
        type: "required",
        message:
          "Please select how many hours your team spends on social media",
      })
      return
    }

    const dataToSubmit = { ...values }

    // If "Other" is selected but no custom industry provided, show error
    if (
      values.industry.some((ind) => ind.value === "other") &&
      !customIndustry.trim()
    ) {
      form.setError("industry", {
        type: "manual",
        message: "Please specify your industry when selecting 'Other'",
      })
      return
    }

    // If custom industry is provided, add it to the industry array
    if (
      customIndustry &&
      values.industry.some((ind) => ind.value === "other")
    ) {
      // Replace the "Other" option with our custom one that includes the user's text
      dataToSubmit.industry = values.industry.map((ind) =>
        ind.value === "other"
          ? {
              value: "other", // Keep the "Other" value
              label: customIndustry, // Use the custom text as the label
            }
          : ind
      )
    }
    setIsLoading(true)
    setError(null)

    const { data, error } = await onboardUser(dataToSubmit)
    if (data) {
      router.push("/dashboard/agents")
    } else {
      console.error(error)
      setError(error || "failed_onboarding")
      setIsLoading(false)
    }
  }

  const handlePrioritiesChange = (value: string, checked: boolean) => {
    if (checked) {
      form.setValue("priorities", [...form.getValues("priorities"), value])
    } else {
      form.setValue(
        "priorities",
        form.getValues("priorities").filter((v) => v !== value)
      )
    }
  }

  const handleHourSelection = (value: string) => {
    // If the same value is clicked again, unselect it
    if (selectedHour === value) {
      setSelectedHour(null)
      form.setValue("hours", 0) // Set to default or appropriate value when unselected
    } else {
      setSelectedHour(value)
      form.setValue("hours", parseInt(value) + 1) // +1 because array index starts at 0
      form.clearErrors("hours")
    }
  }

  return (
    <section className="mx-auto mt-16 flex max-w-lg flex-col gap-4">
      <div
        className={`glassy-gradient-grid absolute top-0 left-0 -z-10 h-screen w-screen overflow-hidden`}
      >
        {/* <div className=" glassy-gradient-grid" /> */}
      </div>
      <h1 className={`text-center text-3xl font-semibold`}>
        Welcome to Agents by Squib
      </h1>
      <p className={`text-muted-foreground text-center`}>
        Let&apos;s customize your experience with a few quick questions
      </p>
      {error && getErrorMessage(error)}
      <Form {...form}>
        <form
          className={`mt-4 flex flex-col gap-4`}
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <FormField
            control={form.control}
            name="industry"
            render={({ field }) => (
              <FormItem className="space-y-0">
                <FormLabel>
                  What industry is your business in?{" "}
                  <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <MultipleSelect
                    {...field}
                    withBackground
                    options={ONBOARDING_INDUSTRY_OPTIONS}
                    placeholder="Select industries..."
                    hidePlaceholderWhenSelected
                    emptyIndicator="No industries found"
                    onChange={field.onChange}
                    value={field.value}
                  />
                </FormControl>
                {hasOther && (
                  <div className="mt-2">
                    <Input
                      placeholder="Please specify your industry"
                      value={customIndustry}
                      onChange={(e) => setCustomIndustry(e.target.value)}
                      className="w-full"
                      autoFocus
                      required
                    />
                    <p className="text-muted-foreground mt-1 text-xs">
                      Please enter your specific industry
                    </p>
                  </div>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="hours"
            render={({ field }) => (
              <FormItem className="space-y-0">
                <FormLabel>
                  How many hours per week does your team spend on social media
                  tasks? <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <div className="flex items-center gap-2">
                    {ONBOARDING_HOUR_LABEL_ARRAY.map((e, i) => (
                      <button
                        key={`rg_i${i}`}
                        type="button"
                        onClick={() => handleHourSelection(`${i}`)}
                        className={`cursor-pointer rounded-md border px-3 py-1 text-sm font-medium transition-colors ${
                          selectedHour === `${i}`
                            ? "bg-primary text-primary-foreground"
                            : "bg-background hover:bg-muted"
                        }`}
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="socialChannels"
            render={({ field }) => (
              <FormItem className="space-y-0">
                <FormLabel>
                  Which social media platforms matter most to your business?{" "}
                  <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <MultipleSelect
                    {...field}
                    withBackground
                    options={ONBOARDING_SOCIAL_CHANNEL_OPTIONS}
                    placeholder="Select social channels..."
                    hidePlaceholderWhenSelected
                    emptyIndicator="No social channels found"
                    onChange={field.onChange}
                    value={field.value}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="priorities"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  What are your top goals for social media?{" "}
                  <span className="text-destructive">*</span>
                </FormLabel>
                <div className="flex flex-wrap gap-2">
                  <FormControl>
                    <PriorityOption
                      value="revenue-growth"
                      checked={field.value.includes("revenue-growth")}
                      onChange={(e) =>
                        handlePrioritiesChange("revenue-growth", e)
                      }
                    >
                      <>
                        <DollarSignIcon className="h-4 w-4" />
                        <span>Revenue growth</span>
                      </>
                    </PriorityOption>
                  </FormControl>
                  <FormControl>
                    <PriorityOption
                      value="outreach"
                      checked={field.value.includes("outreach")}
                      onChange={(e) => handlePrioritiesChange("outreach", e)}
                    >
                      <>
                        <UsersIcon className="h-4 w-4" />
                        <span>Outreach</span>
                      </>
                    </PriorityOption>
                  </FormControl>
                  <FormControl>
                    <PriorityOption
                      value="brand-awareness"
                      checked={field.value.includes("brand-awareness")}
                      onChange={(e) =>
                        handlePrioritiesChange("brand-awareness", e)
                      }
                    >
                      <>
                        <BrainIcon className="h-4 w-4" />
                        <span>Brand awareness</span>
                      </>
                    </PriorityOption>
                  </FormControl>
                  <FormControl>
                    <PriorityOption
                      value="customer-retention"
                      checked={field.value.includes("customer-retention")}
                      onChange={(e) =>
                        handlePrioritiesChange("customer-retention", e)
                      }
                    >
                      <>
                        <MessageSquareIcon className="h-4 w-4" />
                        <span>Customer retention</span>
                      </>
                    </PriorityOption>
                  </FormControl>
                  <FormControl>
                    <PriorityOption
                      value="other"
                      checked={field.value.includes("other")}
                      onChange={(e) => handlePrioritiesChange("other", e)}
                    >
                      <>
                        <PlusIcon className="h-4 w-4" />
                        <span>Other</span>
                      </>
                    </PriorityOption>
                  </FormControl>
                </div>
              </FormItem>
            )}
          />
          <Button loading={isLoading} type="submit">
            Proceed to dashboard
          </Button>
        </form>
      </Form>
    </section>
  )
}

const PriorityOption = ({
  value,
  children,
  checked,
  onChange,
}: {
  value: string
  children: React.ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}) => {
  return (
    <label
      className={`bg-background flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-sm font-medium transition-colors duration-100 select-none ${checked ? "bg-primary hover:bg-primary/90 text-primary-foreground" : "hover:bg-muted"}`}
    >
      <Checkbox
        className="sr-only"
        checked={checked}
        onCheckedChange={onChange}
      />
      {children}
    </label>
  )
}
