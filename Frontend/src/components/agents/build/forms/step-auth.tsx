import { zodResolver } from "@hookform/resolvers/zod"
import React, { useEffect } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import SectionLayout from "@/components/layout/section-layout"

// Define the interfaces locally instead of importing from a non-existent module
export interface AuthData {
  isComplete: boolean
  data: AuthDataType
}

export interface BackgroundData {
  isComplete: boolean
  data: BackgroundDataType
}

export interface AuthDataType {
  username: string
  password: string
  email: string
}

export interface BackgroundDataType {
  linkedIn: string
  website: string
}

// Remove the unused platformNames constant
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
  onUpdateBackground,
  onCancel,
  onContinue,
  mode,
  isLastStep,
}: StepAuthProps) => {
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
    }
  }, [defaultData])

  useEffect(() => {
    if (defaultData) {
      authForm.reset(defaultData.authData.data)
      dataForm.reset(defaultData.backgroundData.data)
    }
  }, [defaultData, authForm, dataForm])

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
