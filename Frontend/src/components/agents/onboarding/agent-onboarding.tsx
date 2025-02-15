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
import { onboardingSchema } from "@/features/agents/lib/schemas"
import completeOnboarding from "@/features/auth/actions/completeOnboarding"
import { hourLabelArray } from "@/features/auth/constants"

const industryOptions: Option[] = [
  { value: "1", label: "Industry 1" },
  { value: "2", label: "Industry 2" },
  { value: "3", label: "Industry 3" },
]
const socialChannelOptions: Option[] = [
  { value: "1", label: "Facebook" },
  { value: "2", label: "Instagram" },
  { value: "3", label: "Twitter" },
  { value: "4", label: "LinkedIn" },
  { value: "5", label: "TikTok" },
]

export default function AgentsOnboarding() {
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
  const onSubmit = async (values: z.infer<typeof onboardingSchema>) => {
    const res = await completeOnboarding(values)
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

  return (
    <section className="flex flex-col gap-4 mt-16 mx-auto max-w-lg">
      <div
        className={`absolute top-0 left-0 h-screen w-screen overflow-hidden glassy-gradient-grid -z-10`}
      >
        {/* <div className=" glassy-gradient-grid" /> */}
      </div>
      <h1 className={`text-3xl font-semibold text-center`}>
        Welcome to Squib Agents
      </h1>
      <p className={`text-muted-foreground text-center`}>
        Please answer a few questions to help set you up for success.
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
                <FormLabel>What industry is your business in?</FormLabel>
                <FormControl>
                  <MultipleSelect
                    {...field}
                    withBackground
                    options={industryOptions}
                    placeholder="Select up to 3 industries..."
                    maxSelected={3}
                    hidePlaceholderWhenSelected
                    emptyIndicator="No industries found"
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
            name="hours"
            render={({ field }) => (
              <FormItem className="space-y-0">
                <FormLabel>
                  How many hours a week does your team spend on social media
                  tasks?
                </FormLabel>
                <FormControl>
                  <RadioGroup.Root
                    className="flex items-center gap-2"
                    onValueChange={field.onChange}
                    defaultValue={field.value.toString()}
                  >
                    {hourLabelArray.map((e, i) => (
                      <RadioGroup.Item
                        key={`rg_i${i}`}
                        value={`${i}`}
                        className="text-sm font-medium py-1 px-3 rounded-md border data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                      >
                        {e}
                      </RadioGroup.Item>
                    ))}
                  </RadioGroup.Root>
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
                  Which social media channels are most important to your
                  business?
                </FormLabel>
                <FormControl>
                  <MultipleSelect
                    {...field}
                    withBackground
                    options={socialChannelOptions}
                    placeholder="Select social channels..."
                    maxSelected={3}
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
                  What&apos;s your company&apos;s goals for social media?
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
      className={`flex items-center text-sm gap-2 p-2 rounded-lg border focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 font-medium transition-colors select-none duration-100 bg-background cursor-pointer ${checked ? "bg-primary hover:bg-primary/90 text-primary-foreground" : "hover:bg-muted"}`}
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
