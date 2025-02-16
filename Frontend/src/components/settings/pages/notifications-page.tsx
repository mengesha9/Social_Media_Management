import React from "react"

import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { z } from "zod"
import { Form, FormField } from "@/components/ui/form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Switch } from "@/components/ui/switch"
import ItemWrapper from "@/components/agents/build/forms/items/item-wrapper"

const notificationsSchema = z.object({
  email: z.object({
    marketing: z.boolean(),
    billing: z.boolean(),
    agent: z.boolean(),
    critical: z.boolean(),
  }),
  push: z.object({
    agentAlerts: z.boolean(),
    billing: z.boolean(),
    changes: z.boolean(),
    sms: z.boolean(),
  }),
  sms: z.object({
    marketing: z.boolean(),
    billing: z.boolean(),
    agent: z.boolean(),
    critical: z.boolean(),
  }),
})

const NotificationsPage = () => {
  const form = useForm<z.infer<typeof notificationsSchema>>({
    resolver: zodResolver(notificationsSchema),
    defaultValues: {
      email: {
        marketing: true,
        billing: true,
        agent: true,
        critical: false,
      },
      push: {
        agentAlerts: true,
        billing: false,
        changes: false,
        sms: false,
      },
      sms: {
        marketing: true,
        billing: false,
        agent: false,
        critical: false,
      },
    },
  })

  const onSubmit = (values: z.infer<typeof notificationsSchema>) => {
    console.log(values)
  }

  const onUpdateSetting = (
    section: "email" | "push" | "sms",
    key:
      | "marketing"
      | "billing"
      | "agent"
      | "critical"
      | "agentAlerts"
      | "changes"
      | "sms",
    value: boolean
  ) => {
    form.setValue(section, {
      ...form.getValues(section),
      [key]: value,
    })
    console.log(form.getValues())
  }

  const updateSettingsConfig = {
    email: {
      marketing: "Marketing campaigns",
      billing: "Billing and payments",
      agent: "Agent activity",
      critical: "Critical changes to agent",
    },
    push: {
      agentAlerts: "Agent activity",
      billing: "Billing and payments",
      changes: "Changes to agent",
      sms: "SMS notifications",
    },
    sms: {
      marketing: "Marketing campaigns",
      billing: "Billing and payments",
      agent: "Agent activity",
      critical: "Critical changes to agent",
    },
  }

  const onCancel = () => {
    console.log("Cancel")
    form.reset()
  }

  return (
    <SectionLayout flexDirection="column" gap="md">
      <StandardHeader
        title="Notification settings"
        subtitle="Default notification settings apply across the platform. These can be overridden by your preferences."
        size="xs"
        className="justify-between"
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={form.handleSubmit(onSubmit)}
          >
            Save Changes
          </Button>
        </div>
      </StandardHeader>
      <Form {...form}>
        <form className="flex flex-col gap-6">
          <div className="border-y border-gray-200 py-4">
            <div className="border-b border-gray-200 pb-4">
              <FormField
                control={form.control}
                name="email"
                render={() => (
                  <ItemWrapper
                    label="Email notifications"
                    labelDescription="These are notifications for campaigns, activities of your agent (likes and other reactions to your posts), and more."
                    direction="row"
                    name="email"
                  >
                    <div className="flex flex-col gap-4 pt-1">
                      {Object.entries(form.watch("email")).map(
                        ([setting, value]) => (
                          <div
                            key={setting}
                            className="flex items-center gap-4"
                          >
                            <Switch
                              id={`email.${setting}`}
                              checked={!!value}
                              onCheckedChange={(value) =>
                                onUpdateSetting(
                                  "email",
                                  setting as
                                    | "marketing"
                                    | "billing"
                                    | "agent"
                                    | "critical",
                                  value
                                )
                              }
                            />
                            <p className="text-sm">
                              {
                                updateSettingsConfig.email[
                                  setting as keyof typeof updateSettingsConfig.email
                                ]
                              }
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  </ItemWrapper>
                )}
              />
            </div>
            <div className="border-b border-gray-200 py-4">
              <FormField
                control={form.control}
                name="push"
                render={() => (
                  <ItemWrapper
                    label="In-App notifications"
                    labelDescription="Send me emails for"
                    direction="row"
                    name="push"
                  >
                    <div className="flex flex-col gap-4 pt-1">
                      {Object.entries(form.watch("push")).map(
                        ([setting, value]) => (
                          <div
                            key={setting}
                            className="flex items-center gap-4"
                          >
                            <Switch
                              id={`push.${setting}`}
                              checked={!!value}
                              onCheckedChange={(value) =>
                                onUpdateSetting(
                                  "push",
                                  setting as
                                    | "agentAlerts"
                                    | "billing"
                                    | "changes"
                                    | "sms",
                                  value
                                )
                              }
                            />
                            <p className="text-sm">
                              {
                                updateSettingsConfig.push[
                                  setting as keyof typeof updateSettingsConfig.push
                                ]
                              }
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  </ItemWrapper>
                )}
              />
            </div>
            <div className="pt-4">
              <FormField
                control={form.control}
                name="sms"
                render={() => (
                  <ItemWrapper
                    label="Phone notifications"
                    labelDescription="Send me SMS for"
                    direction="row"
                    name="sms"
                  >
                    <div className="flex flex-col gap-4 pt-1">
                      {Object.entries(form.watch("sms")).map(
                        ([setting, value]) => (
                          <div
                            key={setting}
                            className="flex items-center gap-4"
                          >
                            <Switch
                              id={`sms.${setting}`}
                              checked={!!value}
                              onCheckedChange={(value) =>
                                onUpdateSetting(
                                  "sms",
                                  setting as
                                    | "marketing"
                                    | "billing"
                                    | "agent"
                                    | "critical",
                                  value
                                )
                              }
                            />
                            <p className="text-sm">
                              {
                                updateSettingsConfig.sms[
                                  setting as keyof typeof updateSettingsConfig.sms
                                ]
                              }
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  </ItemWrapper>
                )}
              />
            </div>
          </div>
        </form>
      </Form>
    </SectionLayout>
  )
}

export default NotificationsPage
