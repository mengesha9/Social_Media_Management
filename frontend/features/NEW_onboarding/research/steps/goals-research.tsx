"use client"
import { useForm } from "react-hook-form"
import { researchGoalsSchema } from "@/schemas/onboarding/research-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormLabel,
  FormItem,
  FormField,
  FormControl,
  FormMessage,
} from "@/components/ui/form"
import { z } from "zod"
import { Separator } from "@/components/ui/separator"
import {
  ChartBarIcon,
  ChartLineIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ShoppingBagIcon,
} from "lucide-react"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { useResearch } from "../research-provider"
import { Checkbox } from "@/components/ui/checkbox"
import { LightBulbIcon } from "@heroicons/react/24/outline"
import { Button } from "@/components/ui/button"

export const researchGoalsCheckboxItems = [
  {
    value: "brand awareness",
    label: "Brand Awareness",
    icon: <LightBulbIcon className="size-4" />,
    description:
      "Increase brand awareness and recognition for your business or product.",
  },
  {
    value: "sales",
    label: "Sales",
    icon: <ShoppingBagIcon className="size-4" />,
    description: "Increase sales and revenue for your business or product.",
  },
  {
    value: "funnel",
    label: "Funnel Users",
    icon: <ChartLineIcon className="size-4" />,
    description:
      "Drive users to your website, or through your sales/growth funnel.",
  },
  {
    value: "account growth",
    label: "Account Growth",
    icon: <ChartBarIcon className="size-4" />,
    description:
      "Grow your social media presence, account's followers, and engagement.",
  },
]

export default function GoalsResearch({
  defaultValues,
}: {
  defaultValues: z.infer<typeof researchGoalsSchema>
}) {
  const { handleInputChange, handleSetFormStep } = useResearch()
  const form = useForm({
    defaultValues,
    resolver: zodResolver(researchGoalsSchema),
  })
  const selectedGoals = form.watch("overallGoals")

  const onSubmit = async (data: z.infer<typeof researchGoalsSchema>) => {
    handleSetFormStep(2)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Goals</h2>
          <p className="text-muted-foreground text-sm">
            Please provide some goals for your research.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(0)}>
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          <Button
            type="submit"
            form="target-form"
            loading={form.formState.isSubmitting}
          >
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>
      <Separator className="my-4" />

      <div className="rounded-lg lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          <form
            className="space-y-4 lg:space-y-6"
            id="target-form"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <FormField
              control={form.control}
              name="overallGoals"
              render={() => (
                <FormItem>
                  <FormLabel>
                    What are your overall goals with Persona by Squib?
                  </FormLabel>
                  <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-4">
                    {researchGoalsCheckboxItems.map((item) => (
                      <FormField
                        key={item.value}
                        control={form.control}
                        name="overallGoals"
                        render={({ field }) => (
                          <FormItem key={item.value} className="group">
                            <FormControl>
                              <Checkbox
                                className="sr-only"
                                checked={field.value?.includes(item.value)}
                                onCheckedChange={(checked) => {
                                  const newValues = checked
                                    ? [...field.value, item.value]
                                    : field.value?.filter(
                                        (value) => value !== item.value
                                      )
                                  field.onChange(newValues)
                                  handleInputChange(newValues, "overallGoals")
                                }}
                              />
                            </FormControl>
                            <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 hover:bg-muted flex cursor-pointer flex-col items-start gap-1 rounded-md border p-2 transition-colors duration-100">
                              <div className="flex items-center gap-2">
                                <div className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:text-primary group-[:has(input:checked)]:bg-primary/20 text-foreground/80 rounded border p-2 transition-colors duration-100">
                                  {item.icon}
                                </div>
                                <span className="text-foreground/80 group-[:has(input:checked)]:text-foreground font-medium transition-colors duration-100">
                                  {item.label}
                                </span>
                              </div>
                              <p className="text-muted-foreground/80 group-[:has(input:checked)]:text-muted-foreground text-sm transition-colors duration-100">
                                {item.description}
                              </p>
                            </FormLabel>
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="audienceTarget"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Who is your target audience?</FormLabel>
                  <TextareaWithLimit
                    {...field}
                    className="h-24"
                    placeholder="Anyone who is interested in drones and autonomous vehicles..."
                    maxLength={400}
                    onBlur={(e) => {
                      handleInputChange(e.target.value, "audienceTarget")
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            {selectedGoals.includes("brand awareness") && (
              <FormField
                control={form.control}
                name="brandAwarenessFeatures"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <LightBulbIcon className="size-3" />
                      What aspects of your brand are you looking to bring
                      awareness to?
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-24"
                      placeholder="We want to highlight our brands commitment to sustainability..."
                      maxLength={400}
                      onBlur={(e) => {
                        handleInputChange(
                          e.target.value,
                          "brandAwarenessFeatures"
                        )
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {selectedGoals.includes("sales") && (
              <div className="grid grid-cols-2 items-start gap-6">
                <FormField
                  control={form.control}
                  name="productDescription"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <ShoppingBagIcon className="size-3" />
                        How would you describe the product you are selling?
                      </FormLabel>
                      <TextareaWithLimit
                        {...field}
                        className="h-24"
                        placeholder="Our product is a high-quality drone that is easy to use and has a long battery life..."
                        maxLength={400}
                        onBlur={(e) => {
                          handleInputChange(
                            e.target.value,
                            "productDescription"
                          )
                        }}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="productValueProposition"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <ShoppingBagIcon className="size-3" />
                        What is the value proposition of your product?
                      </FormLabel>
                      <TextareaWithLimit
                        {...field}
                        className="h-24"
                        placeholder="Our drone has the longest battery life on the market..."
                        maxLength={400}
                        onBlur={(e) => {
                          handleInputChange(
                            e.target.value,
                            "productValueProposition"
                          )
                        }}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}
            {selectedGoals.includes("funnel") && (
              <FormField
                control={form.control}
                name="targetFunnel"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <ChartLineIcon className="size-3" />
                      What is the target funnel you are looking to drive users
                      through?
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-24"
                      placeholder="We want to drive users to our website, then we want to..."
                      maxLength={400}
                      onBlur={(e) => {
                        handleInputChange(e.target.value, "targetFunnel")
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {selectedGoals.includes("account growth") && (
              <FormField
                control={form.control}
                name="accountGrowthGoals"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <ChartBarIcon className="size-3" />
                      How would you like to grow your social media accounts?
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-24"
                      placeholder="Engage with our audience more than creating posts..."
                      maxLength={400}
                      onBlur={(e) => {
                        handleInputChange(e.target.value, "accountGrowthGoals")
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            <FormField
              control={form.control}
              name="additionalGoals"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Any additional goals you would like to add?
                  </FormLabel>
                  <TextareaWithLimit
                    {...field}
                    className="h-24"
                    placeholder="We want to get Elon Musk to repost one of our posts..."
                    maxLength={400}
                    onBlur={(e) => {
                      handleInputChange(e.target.value, "additionalGoals")
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </div>
    </div>
  )
}
