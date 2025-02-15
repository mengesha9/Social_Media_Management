"use client"

import { CheckBadgeIcon } from "@heroicons/react/24/outline"

import Card from "@/components/interface/card/card"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { ArrowLeftIcon } from "@heroicons/react/24/outline"
import { AgentSetup } from "@/hooks/use-setup"
import { Form, FormControl, FormItem, FormField } from "@/components/ui/form"
import { Switch } from "@/components/ui/switch"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { cn } from "@/lib/utils"

interface BillingDisplayProps {
  onBack?: () => void
  onSkip?: () => void
  agentSetup: AgentSetup
  onSuccess: () => void
  display?: {
    back: boolean
    skip: boolean
  }
}

const billingSchema = z.object({
  planType: z.enum(["month", "year"]),
})

const BillingDisplay = ({
  onBack,
  onSkip,
  agentSetup,
  onSuccess,
  display = {
    back: true,
    skip: true,
  },
}: BillingDisplayProps) => {
  const planDetails = {
    month: {
      price: "$20.00/month",
      description: "Billed monthly",
    },
    year: {
      price: "$16.50/month",
      description: "Billed yearly",
    },
  }

  const form = useForm<z.infer<typeof billingSchema>>({
    resolver: zodResolver(billingSchema),
    defaultValues: {
      planType: "year",
    },
  })

  const onSubmit = (values: z.infer<typeof billingSchema>) => {
    console.log("onSubmit: ", values)
  }

  const onPayment = () => {
    console.log("onPayment: ", agentSetup)
    form.handleSubmit(onSubmit)
    onSuccess()
  }

  const billingForm = (
    <Form {...form}>
      <form>
        <FormField
          control={form.control}
          name="planType"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <div className="flex flex-col gap-4">
                  <div className="flex flex-row items-center gap-3">
                    <span
                      className={cn(
                        "text-sm text-gray-700",
                        field.value === "month" && "text-gray-50"
                      )}
                    >
                      Billed monthly
                    </span>
                    <Switch
                      checked={field.value === "year"}
                      onCheckedChange={(checked) => {
                        field.onChange(checked ? "year" : "month")
                      }}
                    />
                    <span
                      className={cn(
                        "text-sm text-gray-700",
                        field.value === "year" && "text-gray-50"
                      )}
                    >
                      Billed yearly
                    </span>
                  </div>
                  <input
                    placeholder={planDetails[field.value].price}
                    disabled
                    className="bg-[#1C1B1B] border border-[#272626] h-12 py-2 px-3 rounded-md w-1/2 text-sm font-medium text-white placeholder:text-white placeholder:font-medium"
                  />
                </div>
              </FormControl>
            </FormItem>
          )}
        />
      </form>
    </Form>
  )

  return (
    <Card direction="row" type="default" theme="dark" className="shadow-sm">
      <SectionLayout
        flexDirection="column"
        gap="lg"
        horizontalPadding="none"
        className="w-[70%]"
      >
        <SectionLayout flexDirection="column" gap="xs" horizontalPadding="none">
          {display && display.back && (
            <div className="flex flex-row items-center">
              <Button
                className="w-fit p-0 text-white font-semibold"
                variant="link"
                size="sm"
                onClick={onBack}
              >
                <ArrowLeftIcon className="w-4 h-4" />
                <span>Back</span>
              </Button>
            </div>
          )}
          <StandardHeader
            title="Selected billing option"
            className="flex-row-reverse justify-end"
            direction="row"
            containerGap="xs"
            theme="dark"
            size="sm"
          />
        </SectionLayout>
        {billingForm}
        <SectionLayout flexDirection="row" gap="sm" horizontalPadding="none">
          <Button className="w-fit" size="sm" onClick={onPayment}>
            <span>Pay now and continue</span>
            <CheckBadgeIcon className="w-4 h-4" />
          </Button>
          {display && display.skip && (
            <Button
              className="w-fit"
              variant="outline"
              size="sm"
              onClick={onSkip}
            >
              <span>Skip, I&apos;ll pay later</span>
            </Button>
          )}
        </SectionLayout>
      </SectionLayout>
    </Card>
  )
}

export default BillingDisplay
