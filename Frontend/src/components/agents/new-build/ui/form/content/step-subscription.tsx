import React from "react"

import { HeaderInfo } from "@/hooks/agents/constants"

import GridSection from "@/components/layout/grid/grid-section"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import StandardHeader from "@/components/interface/header/standard-header"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { CalendarDaysIcon, ClockIcon } from "@heroicons/react/24/outline"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form"
import FieldLabel from "../field/field-label"
import Separator from "@/components/interface/separator/separator"

const formSchema = z.object({
  plan: z.enum(["monthly", "hourly"]),
})

export default function StepSubscription({
  onBack,
  onPayment,
}: {
  onBack: () => void
  onPayment: (plan: "monthly" | "hourly") => Promise<boolean>
}) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      plan: "monthly",
    },
  })

  const selectedPlan = useWatch({
    control: form.control,
    name: "plan",
  })

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    onPayment(data.plan)
    console.log("Data: ", data)
  }

  return (
    <GridSection columns={3} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.SUBSCRIPTION.title}
          subtitle={HeaderInfo.SUBSCRIPTION.subtitle}
          size="xs"
        />
        <SectionWrapper gap="md">
          <Form {...form}>
            <form className="flex flex-col gap-4">
              <FormField
                control={form.control}
                name="plan"
                render={({ field }) => (
                  <FormItem className="flex flex-row gap-2">
                    <FieldLabel
                      label="Plan"
                      description="Choose the plan that best suits your needs"
                      direction="row"
                      required={true}
                      htmlFor="plan"
                    />
                    <FormControl>
                      <div className="flex flex-row gap-4 w-full">
                        <SubscriptionCard
                          title="Monthly"
                          price="2,000"
                          description="For small-to-medium teams scaling up"
                          onClick={() => field.onChange("monthly")}
                          selected={selectedPlan === "monthly"}
                          icon={CalendarDaysIcon}
                          priceNote="USD per month"
                        />
                        <SubscriptionCard
                          title="Hourly"
                          price="17.50"
                          description="To test the power of agents"
                          onClick={() => field.onChange("hourly")}
                          selected={selectedPlan === "hourly"}
                          icon={ClockIcon}
                          priceNote="USD per hour"
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </SectionWrapper>
      </SectionWrapper>
      <div className="flex flex-row justify-between">
        <Button variant="outline" onClick={onBack} size="sm" type="button">
          Back
        </Button>
        <div className="flex flex-row gap-2">
          <Button
            size="sm"
            type="button"
            onClick={() => onSubmit(form.getValues())}
          >
            Pay with Stripe
          </Button>
        </div>
      </div>
    </GridSection>
  )
}

export function SubscriptionCard({
  title,
  price,
  description,
  onClick,
  selected,
  icon: Icon,
  priceNote,
}: {
  title: string
  price: string
  description: string
  onClick: () => void
  selected: boolean
  icon: React.ComponentType<{ className: string }>
  priceNote: string
}) {
  return (
    <button
      className={cn(
        "group flex flex-col gap-4 flex-1 text-left border border-gray-200 rounded-md p-4 bg-white transition-all duration-300 hover:bg-gray-50 hover:shadow-sm",
        selected && "shadow-sm bg-gray-50"
      )}
      onClick={onClick}
      type="button"
    >
      {Icon && (
        <div className="group-hover:hidden flex flex-row w-fit gap-2 border border-gray-200 rounded-md p-2">
          <Icon className="w-5 h-5 text-gray-700" />
        </div>
      )}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{title}</h3>
          <p className="flex flex-row items-start gap-1 text-4xl text-gray-950">
            <span className="text-sm text-gray-900 pt-1">$</span>
            {price}
          </p>
          <p className="text-sm font-medium text-gray-500">{priceNote}</p>
        </div>
        <Separator className="w-full group-hover:block hidden" />
        <p className="text-sm text-gray-700 group-hover:block hidden">
          {description}
        </p>
      </div>
    </button>
  )
}
