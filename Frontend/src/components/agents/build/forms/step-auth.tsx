import { zodResolver } from "@hookform/resolvers/zod"
import React, { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Form } from "@/components/ui/form"
import Card from "@/components/interface/card/card"
import { Button } from "@/components/ui/button"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import VideoTutorial from "@/features/branding/components/video-tutorial"
import GridLayout from "@/components/layout/grid/grid-layout"
import GridSection from "@/components/layout/grid/grid-section"
import StandardInput from "@/components/agents/build/forms/items/standard-input"
import {
  AuthData,
  BackgroundData,
  AuthDataType,
  BackgroundDataType,
} from "@/hooks/use-agent"
import AlertMessage from "@/components/interface/alert/alert-message"

// Map of platform names to their display names
const platformNames: Record<string, string> = {
  twitter: "X",
  x: "X",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  discord: "Discord",
  telegram: "Telegram",
  instagram: "Instagram",
  slack: "Slack",
}

const authSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
})

const dataSchema = z.object({
  linkedIn: z.string().optional(),
  website: z.string().optional(),
})

interface StepAuthProps {
  defaultData?: {
    authData: AuthData
    backgroundData: BackgroundData
  }
  onUpdateAuth: (values: AuthDataType) => void
  onUpdateBackground: (values: BackgroundDataType) => void
  onCancel: () => void
  onContinue: () => void
  mode: "build" | "modify" | "clone"
  isLastStep: boolean
  platform?: string
}

const StepAuth = ({
  defaultData,
  onUpdateAuth,
  onUpdateBackground,
  onCancel,
  onContinue,
  mode,
  isLastStep,
  platform = 'x'
}: StepAuthProps) => {
  const platformName = platformNames[platform] || 'X'

  const [isAuthenticated, setIsAuthenticated] = useState(
    defaultData?.authData.isComplete || false
  )
  const authForm = useForm<z.infer<typeof authSchema>>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      username: defaultData?.authData.data.username || "",
      password: defaultData?.authData.data.password || "",
      email: defaultData?.authData.data.email || "",
    },
  })

  const dataForm = useForm<z.infer<typeof dataSchema>>({
    resolver: zodResolver(dataSchema),
    defaultValues: {
      linkedIn: defaultData?.backgroundData.data.linkedIn || "",
      website: defaultData?.backgroundData.data.website || "",
    },
  })

  useEffect(() => {
    if (defaultData) {
      console.log("defaultData", defaultData)
      setIsAuthenticated(defaultData.authData.isComplete)
    }
  }, [defaultData])

  useEffect(() => {
    if (defaultData) {
      authForm.reset(defaultData.authData.data)
      dataForm.reset(defaultData.backgroundData.data)
    }
  }, [defaultData, authForm, dataForm])

  const onSubmitAuth = (values: z.infer<typeof authSchema>) => {
    onUpdateAuth(values as AuthDataType)
  }

  const onSubmitData = (values: z.infer<typeof dataSchema>) => {
    console.log("Background data being submitted:", values)
    onUpdateBackground(values as BackgroundDataType)
    if (!isLastStep && onContinue) {
      onContinue()
    }
  }

  const onCancelBuild = () => {
    authForm.reset()
    dataForm.reset()
    onCancel()
  }

  return (
    <SectionLayout
      flexDirection="column"
      gap="md"
      horizontalPadding="none"
      paddingBottom="md"
    >
      <Card className="h-full">
        <StandardHeader
          title={`Autofill from ${platformName}`}
          subtitle={`Enter your ${platformName} account details to autofill key fields`}
          size="xs"
        />
        <Card>
          <GridLayout columns={5} gap="md">
            <GridSection columns={3} paddingTop="none" gap="sm">
              <Form {...authForm}>
                <form className="flex flex-col gap-6">
                  <StandardInput
                    label={"Username"}
                    placeholder={`Enter your ${platformName} username`}
                    control={authForm.control}
                    name="username"
                    required
                  />
                  <StandardInput
                    label={"Password"}
                    placeholder={`Enter your ${platformName} password`}
                    control={authForm.control}
                    name="password"
                    type="password"
                    required
                  />
                  <StandardInput
                    label={"Email"}
                    placeholder={`Enter your ${platformName} email`}
                    control={authForm.control}
                    name="email"
                    type="email"
                    required
                  />
                </form>
              </Form>
              {!isAuthenticated && (
                <Button
                  size="sm"
                  variant="outline-primary"
                  onClick={authForm.handleSubmit(onSubmitAuth)}
                  className="w-fit"
                >
                  Authenticate Account
                </Button>
              )}
            </GridSection>
            <GridSection columns={2} paddingTop="none" className="h-fit">
              <VideoTutorial
                header={`Don't know how to get ${platformName} cache cookies?`}
                subtitle={`This short clip demonstrates step by step how to export and paste cache cookies from your ${platformName} account`}
                size="md"
              />
            </GridSection>
          </GridLayout>
          {isAuthenticated && (
            <AlertMessage
              header="Authentication successful"
              subheading={`We'll analyze data from your ${platformName} account to understand how you interact with content. This helps us personalize your AI agent to reflect your unique preferences.`}
              variant="success"
              horizontalPadding="none"
              buttonText="Learn more"
              buttonOnClick={() => {}}
            />
          )}
        </Card>
        <Card>
          <Form {...dataForm}>
            <form className="flex flex-col gap-6">
              <StandardInput
                label={"LinkedIn"}
                labelDescription="Enter your LinkedIn URL to autofill key fields"
                placeholder="Enter your LinkedIn URL"
                control={dataForm.control}
                name="linkedIn"
                displayType="row"
                required
              />
              <StandardInput
                label={"Website"}
                labelDescription="Enter your personal website URL to autofill key fields"
                placeholder="Enter your personal website URL"
                control={dataForm.control}
                name="website"
                displayType="row"
                required
              />
            </form>
          </Form>
        </Card>
      </Card>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" onClick={onCancelBuild}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={dataForm.handleSubmit(onSubmitData)}
          disabled={
            mode === "modify" && isLastStep && !dataForm.formState.isDirty
          }
        >
          {mode === "build" ? "Continue" : isLastStep ? "Update" : "Continue"}
          {mode === "build" && <ArrowRightIcon className="w-4 h-4" />}
        </Button>
      </div>
    </SectionLayout>
  )
}

export default StepAuth
