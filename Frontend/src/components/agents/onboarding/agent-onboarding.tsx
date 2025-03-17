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
import MultipleSelect from "@/components/ui/multiple-select"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Option } from "@/components/ui/multiple-select"
import * as RadioGroup from "@radix-ui/react-radio-group"
import { useRouter } from "next/navigation"
import { Checkbox } from "@/components/ui/checkbox"
import {
  BrainIcon,
  DollarSignIcon,
  MessageSquareIcon,
  PlusIcon,
  UsersIcon,
} from "lucide-react"
import {
  onboardingSchema,
  multipleSelectSchema,
} from "@/features/agents/lib/schemas"
import completeOnboarding from "@/features/auth/actions/completeOnboarding"
import { hourLabelArray } from "@/features/auth/constants"
import { Input } from "@/components/ui/input"
import { useEffect, useState } from "react"

const industryOptions: Option[] = [
  { value: "1", label: "Technology" },
  { value: "2", label: "Healthcare" },
  { value: "3", label: "Finance" },
  { value: "4", label: "E-commerce" },
  { value: "5", label: "Education" },
  { value: "6", label: "Manufacturing" },
  { value: "7", label: "Hospitality" },
  { value: "8", label: "Real Estate" },
  { value: "9", label: "Other" },
]
const socialChannelOptions: Option[] = [
  { value: "1", label: "Facebook" },
  { value: "2", label: "Instagram" },
  { value: "3", label: "Twitter" },
  { value: "4", label: "LinkedIn" },
  { value: "5", label: "TikTok" },
]

export default function AgentsOnboarding() {
  const [showCustomIndustry, setShowCustomIndustry] = useState(false)
  const [customIndustry, setCustomIndustry] = useState("")
  const [selectedHour, setSelectedHour] = useState<string | null>(null)

  const form = useForm<z.infer<typeof onboardingSchema>>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      industry: [],
      hours: 1,
      socialChannels: [],
      priorities: [],
    },
  })

  // Check if "Other" is selected in industry options
  useEffect(() => {
    const industries = form.getValues("industry")
    const hasOther = industries.some((ind) => ind.value === "9")
    setShowCustomIndustry(hasOther)
  }, [form.watch("industry")])

  const router = useRouter()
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
      values.industry.some((ind) => ind.value === "9") &&
      !customIndustry.trim()
    ) {
      form.setError("industry", {
        type: "manual",
        message: "Please specify your industry when selecting 'Other'",
      })
      return
    }

    // If custom industry is provided, add it to the industry array
    if (customIndustry && values.industry.some((ind) => ind.value === "9")) {
      // Create a custom industry option with the user's text
      const customIndustryOption = {
        value: "9", // Keep the "Other" value
        label: customIndustry, // Use the custom text as the label
      }

      // Replace the "Other" option with our custom one that includes the user's text
      dataToSubmit.industry = values.industry.map((ind) =>
        ind.value === "9" ? customIndustryOption : ind
      )
    }

    const res = await completeOnboarding(dataToSubmit)
    console.log(res)
    if (res.success) {
      console.log("yay")
      router.push("/dashboard/ai-agents")
    } else {
      console.error(res.error)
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
    <section className="flex flex-col gap-4 mt-16 mx-auto max-w-lg">
      <div
        className={`absolute top-0 left-0 h-screen w-screen overflow-hidden glassy-gradient-grid -z-10`}
      >
        {/* <div className=" glassy-gradient-grid" /> */}
      </div>
      <h1 className={`text-3xl font-semibold text-center`}>
        Welcome to Agents by Squib
      </h1>
      <p className={`text-muted-foreground text-center`}>
        Let&apos;s customize your experience with a few quick questions
      </p>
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
                    options={industryOptions}
                    placeholder="Select industries..."
                    hidePlaceholderWhenSelected
                    emptyIndicator="No industries found"
                    onChange={field.onChange}
                    value={field.value}
                  />
                </FormControl>
                {showCustomIndustry && (
                  <div className="mt-2">
                    <Input
                      placeholder="Please specify your industry"
                      value={customIndustry}
                      onChange={(e) => setCustomIndustry(e.target.value)}
                      className="w-full"
                      autoFocus
                      required
                    />
                    <p className="text-xs text-muted-foreground mt-1">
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
                    {hourLabelArray.map((e, i) => (
                      <button
                        key={`rg_i${i}`}
                        type="button"
                        onClick={() => handleHourSelection(`${i}`)}
                        className={`text-sm font-medium py-1 px-3 rounded-md border transition-colors ${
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
                    options={socialChannelOptions}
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
                        <DollarSignIcon className="w-4 h-4" />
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
                        <UsersIcon className="w-4 h-4" />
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
                        <BrainIcon className="w-4 h-4" />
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
                        <MessageSquareIcon className="w-4 h-4" />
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
                        <PlusIcon className="w-4 h-4" />
                        <span>Other</span>
                      </>
                    </PriorityOption>
                  </FormControl>
                </div>
              </FormItem>
            )}
          />
          <Button loading={form.formState.isSubmitting} type="submit">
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
      className={`flex items-center text-sm gap-2 p-2 rounded-lg border font-medium transition-colors select-none duration-100 bg-background cursor-pointer ${checked ? "bg-primary hover:bg-primary/90 text-primary-foreground" : "hover:bg-muted"}`}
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
