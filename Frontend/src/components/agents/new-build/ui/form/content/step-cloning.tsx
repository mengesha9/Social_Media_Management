"use client"

import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { useProgress } from "@/store/agents/use-progress"

import { HeaderInfo } from "@/hooks/agents/constants"
import { CloningSchema, BuildSchema } from "@/hooks/agents/types"
import { cloningSchema } from "@/hooks/agents/zod"

import { Form, FormField } from "@/components/ui/form"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import FieldCollection from "@/components/agents/new-build/ui/form/field/field-collection"
import { Button } from "@/components/ui/button"

type StepCloningProps = {
  values: BuildSchema
  onNext: (data: CloningSchema) => void
  onBack: () => void
}

export default function StepCloning({
  values,
  onNext,
  onBack,
}: StepCloningProps) {
  const { updateStage } = useProgress()
  const form = useForm<z.infer<typeof cloningSchema>>({
    resolver: zodResolver(cloningSchema),
    defaultValues: {
      websites: values.websites,
      inspiration: values.inspiration,
    },
  })

  const onSubmit = (data: z.infer<typeof cloningSchema>) => {
    updateStage("stage1", "cloning", true)
    onNext(data)
  }

  return (
    <GridSection columns={2} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.CLONING.title}
          subtitle={HeaderInfo.CLONING.subtitle}
          size="xs"
        />
        <Form {...form}>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="websites"
                render={({ field }) => (
                  <FieldCollection
                    label="Websites"
                    onChange={field.onChange}
                    values={field.value || []}
                    direction="column"
                    placeholder="Enter website URL"
                    buttonMessage="Add Website"
                    labelNote="(Maximum 2)"
                    maxItems={2}
                  />
                )}
              />
              <FormField
                control={form.control}
                name="inspiration"
                render={({ field }) => (
                  <FieldCollection
                    label="Inspiration"
                    onChange={field.onChange}
                    values={field.value || []}
                    direction="column"
                    placeholder="Enter website URL"
                    buttonMessage="Add Website"
                    labelNote="(Maximum 2)"
                    maxItems={2}
                  />
                )}
              />
            </form>
          </SectionWrapper>
        </Form>
      </SectionWrapper>
      <div className="flex flex-row justify-between">
        <Button variant="outline" onClick={onBack} size="sm" type="button">
          Back
        </Button>
        <Button onClick={form.handleSubmit(onSubmit)} size="sm" type="button">
          Begin Build
        </Button>
      </div>
    </GridSection>
  )
}
