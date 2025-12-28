"use client"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Separator } from "@/components/ui/separator"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { researchGoalsSchema } from "@/schemas/onboarding/research-schemas"
import researchGoalsCheckboxItems from "@/types/onboarding-goal-object"
import { LightBulbIcon } from "@heroicons/react/24/outline"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ChartBarIcon,
  ChartLineIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ShoppingBagIcon,
} from "lucide-react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { useResearch } from "../research-provider"

export default function GoalsResearch({
  defaultValues,
}: {
  defaultValues: z.infer<typeof researchGoalsSchema>
}) {
  const { handleInputChange, handleSetFormStep } = useResearch()
  const form = useForm({
    defaultValues,
    resolver: zodResolver(researchGoalsSchema as any),
  })
  const selectedGoals = form.watch("overallGoals")

  const onSubmit = async (data: z.infer<typeof researchGoalsSchema>) => {
    handleSetFormStep(2)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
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
          <Button type="submit" form="target-form" loading={form.formState.isSubmitting}>
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>
      <Separator className="my-4" />

      <div className="rounded-lg pb-4 lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          <form
            className="space-y-6 lg:space-y-8"
            id="target-form"
            onSubmit={form.handleSubmit(onSubmit)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
              }
            }}
          >
            <FormField
              control={form.control}
              name="overallGoals"
              render={() => (
                <FormItem>
                  <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                    What are your overall goals you hope to achieve using Persona by Squib?
                  </FormLabel>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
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
                                    : field.value?.filter((value: string) => value !== item.value)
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
                  <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                    <span className="flex items-center gap-2">
                      Who is your target audience?
                      <TooltipProvider>
                        <Tooltip delayDuration={0}>
                          <TooltipTrigger asChild>
                            <span className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                              ?
                            </span>
                          </TooltipTrigger>
                          <TooltipContent
                            side="top"
                            className="bg-background/95 border-border text-muted-foreground max-w-xs backdrop-blur-sm"
                          >
                            <div className="space-y-2">
                              <p>
                                Describe who you want to reach and engage with through your content.
                              </p>
                              <p className="text-xs">
                                Be specific about demographics, interests, or professional roles.
                                This helps your agent tailor its communication style and topics.
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </span>
                  </FormLabel>
                  <TextareaWithLimit
                    {...field}
                    className="h-24"
                    placeholder="Founders, business owners, and entrepreneurs who are..."
                    maxLength={2000}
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
                      What aspects of your brand are you looking to bring awareness to?
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-24"
                      placeholder="I want to highlight our brands commitment to sustainability..."
                      maxLength={2000}
                      onBlur={(e) => {
                        handleInputChange(e.target.value, "brandAwarenessFeatures")
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {selectedGoals.includes("sales") && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <FormField
                  control={form.control}
                  name="productDescription"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <ShoppingBagIcon className="size-3" />
                        How would you describe the product or service you are selling?
                      </FormLabel>
                      <TextareaWithLimit
                        {...field}
                        className="h-24"
                        placeholder="Our product is a high-quality drone that is easy to use and has a long battery life..."
                        maxLength={2000}
                        onBlur={(e) => {
                          handleInputChange(e.target.value, "productDescription")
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
                        What is the value proposition of your product or service?
                      </FormLabel>
                      <TextareaWithLimit
                        {...field}
                        className="h-24"
                        placeholder="Our drone can be flown autonomously..."
                        maxLength={2000}
                        onBlur={(e) => {
                          handleInputChange(e.target.value, "productValueProposition")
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
                      What is the target funnel you are looking to drive users to through your
                      socials?
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-24"
                      placeholder="We want to organically drive users to our website, then we want to..."
                      maxLength={2000}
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
                      What kind of audience are you looking to build with your socials?
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-24"
                      placeholder="I want to grow a following of entrepreneurs focused on..."
                      maxLength={2000}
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
                  <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                    <span className="flex items-center gap-2">
                      Any additional goals or KPIs you would like to add?
                      <TooltipProvider>
                        <Tooltip delayDuration={0}>
                          <TooltipTrigger asChild>
                            <span className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                              ?
                            </span>
                          </TooltipTrigger>
                          <TooltipContent
                            side="top"
                            className="bg-background/95 border-border text-muted-foreground max-w-xs backdrop-blur-sm"
                          >
                            <div className="space-y-2">
                              <p>
                                Share measurable objectives or outcomes you want to achieve with
                                your agent.
                              </p>
                              <p className="text-xs">
                                Examples: "Increase engagement by 20%", "Generate 10 leads per
                                month", or "Build thought leadership in AI".
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </span>
                  </FormLabel>
                  <TextareaWithLimit
                    {...field}
                    className="h-24"
                    placeholder="I want to get Nikita Biers to repost one of my posts..."
                    maxLength={2000}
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
      <div className="mt-2 flex items-center justify-start gap-2 sm:justify-end">
        <Button variant="outline" onClick={() => handleSetFormStep(0)}>
          <ChevronLeftIcon className="size-4" />
          Back
        </Button>
        <Button type="submit" form="target-form" loading={form.formState.isSubmitting}>
          Save & Continue
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>
    </div>
  )
}
